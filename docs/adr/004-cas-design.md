# ADR-004: Content-Addressed Storage Design

## Status

Accepted

## Context

KGEN requires efficient caching and storage mechanisms to support:
- Fast regeneration of previously generated artifacts
- Deduplication of identical content across projects
- Immutable storage for compliance and audit requirements
- Distributed collaboration with consistent artifact references
- Performance optimization for large-scale knowledge graph processing

Traditional file-based caching approaches have limitations:
- Cache invalidation complexity with composite dependencies
- Storage inefficiency due to duplicate content
- Difficulty in sharing cached artifacts across teams
- Weak integrity guarantees for cached content

## Decision

We adopt a **Content-Addressed Storage (CAS) design** based on cryptographic hashes where:

1. **Content determines address** - SHA-256 hash of content becomes its unique identifier
2. **Immutable storage** - Content never changes once stored (hash collision protection)
3. **Automatic deduplication** - Identical content stored only once regardless of source
4. **Cryptographic integrity** - Hash verification ensures content has not been corrupted
5. **Git-compatible addressing** - Leverage git's object model where applicable

## Architecture

### Storage Layout
```
.kgen/
└── cas/                    # Content-Addressed Storage
    ├── objects/            # Content objects by hash
    │   ├── ab/
    │   │   └── cd12...ef   # SHA-256 hash (first 2 chars as directory)
    │   └── 12/
    │       └── 34ab...cd   # Content stored by full hash
    ├── refs/               # Named references to content hashes
    │   ├── templates/      # Template reference mappings
    │   └── outputs/        # Generated output references
    ├── index/              # Content metadata and search index
    │   ├── by-type.json    # Content organized by type
    │   └── by-source.json  # Content organized by source file
    └── gc/                 # Garbage collection metadata
        └── reachable.json  # Reachability analysis for cleanup
```

### Content Addressing Scheme
```javascript
// Content hash computation
function computeHash(content) {
    return crypto
        .createHash('sha256')
        .update(content, 'utf8')
        .digest('hex');
}

// Storage path from hash
function hashToPath(hash) {
    const prefix = hash.substring(0, 2);
    const suffix = hash.substring(2);
    return `objects/${prefix}/${suffix}`;
}
```

### Object Storage Interface
```javascript
class ContentAddressedStorage {
    async store(content, metadata = {}) {
        const hash = computeHash(content);
        const path = this.hashToPath(hash);
        
        // Store content only if not already present
        if (!await this.exists(hash)) {
            await fs.writeFile(path, content);
            await this.indexContent(hash, metadata);
        }
        
        return hash;
    }
    
    async retrieve(hash) {
        const path = this.hashToPath(hash);
        const content = await fs.readFile(path, 'utf8');
        
        // Verify integrity
        const computedHash = computeHash(content);
        if (computedHash !== hash) {
            throw new IntegrityError(`Hash mismatch: ${hash} != ${computedHash}`);
        }
        
        return content;
    }
    
    async exists(hash) {
        const path = this.hashToPath(hash);
        return fs.exists(path);
    }
}
```

## Integration Patterns

### Template Caching
```javascript
async function renderTemplate(templatePath, context) {
    // Compute cache key from normalized inputs
    const templateContent = await fs.readFile(templatePath, 'utf8');
    const normalizedContext = normalizeContext(context);
    const cacheKey = computeHash(`${templateContent}:${JSON.stringify(normalizedContext)}`);
    
    // Check CAS for cached result
    if (await cas.exists(cacheKey)) {
        return await cas.retrieve(cacheKey);
    }
    
    // Render template and store in CAS
    const rendered = await nunjucks.render(templateContent, context);
    await cas.store(rendered, {
        type: 'rendered-template',
        template: templatePath,
        contextHash: computeHash(JSON.stringify(normalizedContext)),
        timestamp: Date.now()
    });
    
    return rendered;
}
```

### RDF Processing Cache
```javascript
async function processRDF(rdfContent, rules) {
    const inputHash = computeHash(`${rdfContent}:${JSON.stringify(rules)}`);
    
    if (await cas.exists(inputHash)) {
        const cached = JSON.parse(await cas.retrieve(inputHash));
        return cached.processedRDF;
    }
    
    const processed = await applyRDFRules(rdfContent, rules);
    await cas.store(JSON.stringify({
        processedRDF: processed,
        inputHash,
        rules,
        timestamp: Date.now()
    }), {
        type: 'processed-rdf',
        rulesHash: computeHash(JSON.stringify(rules))
    });
    
    return processed;
}
```

### Artifact Generation Pipeline
```javascript
async function generateArtifact(config) {
    const pipeline = [
        { name: 'load-rdf', input: config.rdfPath },
        { name: 'validate-shacl', input: config.shapesPath },
        { name: 'render-template', input: config.templatePath },
        { name: 'post-process', input: config.processors }
    ];
    
    let currentHash = null;
    
    for (const stage of pipeline) {
        const stageKey = computeStageKey(stage, currentHash);
        
        if (await cas.exists(stageKey)) {
            currentHash = stageKey;
            continue; // Use cached result
        }
        
        const result = await executeStage(stage, currentHash);
        currentHash = await cas.store(result, {
            stage: stage.name,
            inputHash: currentHash
        });
    }
    
    return await cas.retrieve(currentHash);
}
```

## Advanced Features

### Garbage Collection
```javascript
class CASGarbageCollector {
    async collectUnreachable(rootRefs) {
        const reachable = new Set();
        const queue = [...rootRefs];
        
        // Mark phase - find all reachable objects
        while (queue.length > 0) {
            const hash = queue.shift();
            if (reachable.has(hash)) continue;
            
            reachable.add(hash);
            const refs = await this.findReferences(hash);
            queue.push(...refs);
        }
        
        // Sweep phase - remove unreachable objects
        const allObjects = await this.listAllObjects();
        const unreachable = allObjects.filter(obj => !reachable.has(obj));
        
        for (const hash of unreachable) {
            await this.deleteObject(hash);
        }
        
        return {
            collected: unreachable.length,
            retained: reachable.size
        };
    }
}
```

### Content Deduplication
```javascript
class DeduplicationAnalyzer {
    async findDuplicates(directory) {
        const files = await glob(`${directory}/**/*`);
        const hashToFiles = new Map();
        
        for (const file of files) {
            const content = await fs.readFile(file, 'utf8');
            const hash = computeHash(content);
            
            if (!hashToFiles.has(hash)) {
                hashToFiles.set(hash, []);
            }
            hashToFiles.get(hash).push(file);
        }
        
        const duplicates = [...hashToFiles.entries()]
            .filter(([hash, files]) => files.length > 1)
            .map(([hash, files]) => ({ hash, files, size: files.length }));
            
        return duplicates;
    }
    
    async calculateSavings(duplicates) {
        let totalSavings = 0;
        
        for (const { hash, files } of duplicates) {
            const content = await cas.retrieve(hash);
            const fileSize = Buffer.byteLength(content, 'utf8');
            const savings = fileSize * (files.length - 1); // Keep one copy
            totalSavings += savings;
        }
        
        return totalSavings;
    }
}
```

### Distributed Synchronization
```javascript
class CASSync {
    async sync(remoteUrl) {
        const localRefs = await this.listLocalRefs();
        const remoteRefs = await this.fetchRemoteRefs(remoteUrl);
        
        // Find missing objects
        const missing = [];
        for (const [ref, hash] of remoteRefs) {
            if (!await cas.exists(hash)) {
                missing.push({ ref, hash });
            }
        }
        
        // Batch download missing objects
        await this.downloadObjects(remoteUrl, missing);
        
        // Update local refs
        for (const { ref, hash } of missing) {
            await this.updateRef(ref, hash);
        }
        
        return {
            synced: missing.length,
            total: remoteRefs.size
        };
    }
}
```

## Security Considerations

### Hash Algorithm Selection
- **SHA-256** chosen for balance of security and performance
- **Collision resistance** - Cryptographically secure against intentional collisions
- **Length** - 64 hex characters provide sufficient uniqueness
- **Performance** - Fast computation on modern hardware

### Integrity Verification
```javascript
async function verifyIntegrity(hash) {
    try {
        const content = await cas.retrieve(hash);
        const computedHash = computeHash(content);
        
        return {
            valid: hash === computedHash,
            hash,
            computedHash,
            corrupted: hash !== computedHash
        };
    } catch (error) {
        return {
            valid: false,
            error: error.message,
            missing: true
        };
    }
}
```

### Access Control
```javascript
class SecureCAS extends ContentAddressedStorage {
    constructor(options = {}) {
        super();
        this.permissions = options.permissions || {};
        this.encryption = options.encryption || null;
    }
    
    async store(content, metadata = {}) {
        // Encrypt sensitive content before storage
        if (this.shouldEncrypt(metadata)) {
            content = await this.encrypt(content);
        }
        
        const hash = computeHash(content);
        await this.checkWritePermission(hash, metadata);
        
        return super.store(content, metadata);
    }
    
    async retrieve(hash) {
        await this.checkReadPermission(hash);
        
        const content = await super.retrieve(hash);
        
        // Decrypt if needed
        if (await this.isEncrypted(hash)) {
            return await this.decrypt(content);
        }
        
        return content;
    }
}
```

## Performance Optimizations

### Chunked Storage
```javascript
class ChunkedCAS extends ContentAddressedStorage {
    constructor(chunkSize = 64 * 1024) { // 64KB chunks
        super();
        this.chunkSize = chunkSize;
    }
    
    async store(content, metadata = {}) {
        if (content.length <= this.chunkSize) {
            return super.store(content, metadata);
        }
        
        // Split into chunks and store separately
        const chunks = this.splitIntoChunks(content);
        const chunkHashes = [];
        
        for (const chunk of chunks) {
            const chunkHash = await super.store(chunk, { type: 'chunk' });
            chunkHashes.push(chunkHash);
        }
        
        // Store chunk manifest
        const manifest = JSON.stringify({
            type: 'chunked-content',
            chunks: chunkHashes,
            originalSize: content.length
        });
        
        return super.store(manifest, {
            ...metadata,
            chunked: true,
            chunkCount: chunks.length
        });
    }
}
```

### Compression
```javascript
const zlib = require('zlib');

class CompressedCAS extends ContentAddressedStorage {
    async store(content, metadata = {}) {
        // Compress content before storage
        const compressed = await zlib.gzip(content);
        const compressedHash = computeHash(compressed);
        
        await super.store(compressed, {
            ...metadata,
            compressed: true,
            originalSize: content.length,
            compressedSize: compressed.length
        });
        
        // Store mapping from content hash to compressed hash
        const contentHash = computeHash(content);
        await this.storeMapping(contentHash, compressedHash);
        
        return contentHash; // Return original content hash
    }
    
    async retrieve(hash) {
        const compressedHash = await this.getMapping(hash);
        const compressed = await super.retrieve(compressedHash);
        
        return zlib.gunzip(compressed);
    }
}
```

## Monitoring and Metrics

### Storage Metrics
```javascript
class CASMetrics {
    async collectMetrics() {
        const objects = await this.listAllObjects();
        const totalSize = await this.calculateTotalSize(objects);
        const duplicates = await this.findDuplicates();
        
        return {
            objectCount: objects.length,
            totalSize: totalSize,
            averageSize: totalSize / objects.length,
            duplicateCount: duplicates.length,
            deduplicationSavings: await this.calculateSavings(duplicates),
            hitRate: await this.getCacheHitRate(),
            gcStats: await this.getGCStats()
        };
    }
}
```

## Consequences

### Positive
- **Deduplication**: Automatic elimination of duplicate content
- **Integrity**: Cryptographic verification prevents corruption
- **Performance**: Fast lookups and caching with high hit rates
- **Immutability**: Content cannot be modified once stored
- **Distribution**: Easy sharing and synchronization across systems

### Negative
- **Storage overhead**: Hash-based directory structure uses more inodes
- **Garbage collection complexity**: Requires reachability analysis
- **Hash collision risk**: Theoretical but extremely unlikely with SHA-256
- **Debugging complexity**: Content references by hash instead of meaningful names

### Risk Mitigation
- **Regular integrity checks**: Automated verification of stored content
- **Backup strategies**: Regular backups with hash verification
- **Monitoring**: Track storage growth and performance metrics
- **Documentation**: Clear mapping between content hashes and logical references

## References

- [Git Object Model](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)
- [IPFS Content Addressing](https://docs.ipfs.io/concepts/content-addressing/)
- [SHA-256 Specification](https://tools.ietf.org/html/rfc6234)
- [Content-Addressable Storage](https://en.wikipedia.org/wiki/Content-addressable_storage)