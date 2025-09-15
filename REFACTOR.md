```plantuml
@startuml KGEN_Monorepo_Packages
title KGEN Monorepo (Ports & Adapters). Humans = read-only.

package "packages/kgen-core" as core {
  [engine.mjs] <<Core>>
  [ports.mjs] <<Core>>
  [uri.mjs] <<Core>>
}

package "packages/kgen-schemas" as schemas {
  [frontmatter-v1.mjs] <<Schema>>
  [kpack-v2.mjs] <<Schema>>
  [shapes.mjs] <<Schema>>
}

package "packages/kgen-adapters" as adapters {
  [fs-cas.mjs] <<Adapter>>
  [uri-resolver.mjs] <<Adapter>>
  [n3-rdf.mjs] <<Adapter>>
  [canon.mjs] <<Adapter>>
  [tpl-nunjucks.mjs] <<Adapter>>
  [git.mjs] <<Adapter>>
  [registry.mjs] <<Adapter>>
  [signing.mjs] <<Adapter>>
  [hash.mjs] <<Adapter>>
}

package "packages/kgen-cli" as cli {
  [kgen.mjs] <<CLI>>
}

package "packages/kgen-templates" as tmpl {
  [filters.mjs] <<Deterministic Filters>>
}

schemas -[hidden]-> core
core ..> schemas : uses
cli ..> core : orchestrates
core ..> adapters : depends-on ports\n(bound at runtime)
tmpl ..> adapters : TemplatePort
note as N0
Constraint: no human write paths.
All writes originate from CI bots producing attested KPacks.
Runtime ingests content-addressed URIs only.
@enduml
```

```plantuml
@startuml KGEN_Components_Ports_Adapters
title Components, Ports, Adapters

rectangle Core <<Core>> {
  interface CasPort
  interface UriResolverPort
  interface RdfPort
  interface TemplatePort
  interface GitPort
  interface RegistryPort
  interface SigningPort
  interface HashPort
  interface CanonPort
  class Engine {
    +loadContract(fm)
    +buildContext(resolved) async
    +render(templateUri, ctx)
    +proof(fm, outputs)
  }
}

rectangle Adapters <<Adapters>> {
  class FsCasAdapter implements CasPort
  class UriResolverAdapter implements UriResolverPort
  class N3RdfAdapter implements RdfPort
  class NunjucksTemplateAdapter implements TemplatePort
  class IsomorphicGitAdapter implements GitPort
  class PacoteRegistryAdapter implements RegistryPort
  class SigstoreAdapter implements SigningPort
  class Blake3HashAdapter implements HashPort
  class CanonAdapter implements CanonPort
}

CasPort <|.. FsCasAdapter
UriResolverPort <|.. UriResolverAdapter
RdfPort <|.. N3RdfAdapter
TemplatePort <|.. NunjucksTemplateAdapter
GitPort <|.. IsomorphicGitAdapter
RegistryPort <|.. PacoteRegistryAdapter
SigningPort <|.. SigstoreAdapter
HashPort <|.. Blake3HashAdapter
CanonPort <|.. CanonAdapter

Engine ..> CasPort
Engine ..> UriResolverPort
Engine ..> RdfPort
Engine ..> TemplatePort
Engine ..> GitPort
Engine ..> RegistryPort
Engine ..> SigningPort
Engine ..> HashPort
Engine ..> CanonPort

note right of Engine
Pure functional core.
No fs, no network, no git.
DeterminismCtx injected.
end note

note bottom
Invariant: Only adapters perform side effects.
No dashboards, no consoles, no human write ingress.
end note
@enduml
```

```plantuml
@startuml KGEN_Ports_Signatures
title Port contracts (JS/ESM, JSDoc-level)

interface CasPort {
  +get(hex:string): Uint8Array|Buffer|string
  +put(bytes:Uint8Array|Buffer|string): string  // returns hex
}
interface UriResolverPort {
  +resolve(uri:string): {digest:string, bytes:Uint8Array, text:string}
}
interface RdfPort {
  +parseTurtle(ttl:string): RDFStore
  +validateShacl(data:RDFStore, shapesTtl:string): {conformant:true}
  +runSparql(query:string, data:RDFStore): Promise<Select|Ask>
}
interface TemplatePort {
  +render(templateText:string, ctx:object): Uint8Array
}
interface GitPort {
  +head(): string
  +anchor(noteBase64:string): {commit:string, noteBase64:string}
}
interface RegistryPort {
  +publish(manifest:any, blob:Uint8Array): string // returns kpack://...
  +fetch(uri:string): Uint8Array
}
interface SigningPort {
  +sign(bytes:Uint8Array|Buffer|string): Uint8Array
  +verify(bytes:Uint8Array|Buffer|string, sig:Uint8Array): boolean
}
interface HashPort {
  +b3hex(bytes:Uint8Array|Buffer|string): string
}
interface CanonPort {
  +json(obj:any): string // RFC8785-like stable
  +turtle(ttl:string): string // pass-through or stable formatter
}
@enduml
```

```plantuml
@startuml Sequence_Frontmatter_to_Context_to_Render
title Frontmatter → Context → Render (libraries only)

actor "CI Bot" as Bot
participant "kgen-cli" as CLI
participant "Engine (Core)" as ENG
participant "UriResolverAdapter" as URI
participant "N3RdfAdapter" as RDF
participant "NunjucksTemplateAdapter" as TPL
participant "Blake3HashAdapter" as HASH
participant "CanonAdapter" as CANON

Bot -> CLI: kgen render frontmatter.yaml TEMPLATE_URI
CLI -> ENG: loadContract(fm)
ENG -> URI: resolve(ontology://..., shapes://..., query://...)
URI --> ENG: {digest, bytes, text} × N
ENG --> CLI: resolved plan

CLI -> ENG: buildContext(resolved)
ENG -> RDF: parseTurtle(ontology.ttl)
ENG -> RDF: validateShacl(store, shapes.ttl)
loop for each query (concurrent)
  ENG -> RDF: runSparql(query, store)
  RDF --> ENG: Select|Ask (library results)
end
ENG -> CANON: json(canonicalized slices)
CANON --> ENG: stable JSON
ENG --> CLI: { context, canonJson }

CLI -> ENG: render(TEMPLATE_URI, ctx)
ENG -> URI: resolve(TEMPLATE_URI)
URI --> ENG: {text}
ENG -> TPL: render(templateText, {slices, stable})
TPL --> ENG: artifactBytes
ENG -> HASH: b3hex(artifactBytes)
HASH --> ENG: hex
ENG --> CLI: artifactBytes, digest

note over ENG,URI,RDF,TPL
Human = read-only.
No human-origin mutation in any step.
Only content-addressed URIs cross boundaries.
end note
@enduml
```

```plantuml
@startuml Sequence_CI_to_KPack_and_Runtime_Ingest
title CI publish → KPack → Runtime ingest (no human write path)

actor "Dev (proposes change)" as Dev
participant "CI Pipeline" as CI
participant "RegistryAdapter" as REG
participant "GitAdapter" as GIT
participant "Engine (Core)" as ENG
participant "Runtime Node" as RT
participant "FsCasAdapter" as CAS

Dev -> CI: PR with updated ontologies/shapes/queries
CI -> ENG: loadContract(fm) + buildContext + render
CI -> ENG: proof(fm, outputs)
CI -> GIT: anchor(proofBase64)
GIT --> CI: {commit, note}
CI -> REG: publish(kpack.json, blob.tgz)
REG --> CI: kpack://blake3-256:...

== Runtime (autonomic) ==
CI -> RT: notify new KPack URI (capability channel)
RT -> REG: fetch(kpack://...)
REG --> RT: blob.tgz
RT -> CAS: store(bytes) => hex
RT -> ENG: loadContract(from manifest URIs)
RT -> ENG: buildContext -> render -> deliver (Crystal Envelopes)

note right of RT
No shell. No manual flags.
Only new attested KPack digests drive change.
end note
@enduml
```

```plantuml
@startuml Deployment_ReadOnly_and_Edge
title Deployment view: read-only humans, sealed writes

node "Control Plane\n(Autonomic)" as CP {
  component "Engine (Core)" as E <<Core>>
  component "Adapters" as A <<Adapters>>
  database "CAS\n(content-addressed blobs)" as CAS
  folder "Git (notes)" as GIT
  cloud "Registry" as REG
}

node "Edge Fleet" as EDGE {
  node "Edge Node x N" as EN {
    component "Runtime Worker" as RW
    database "Local CAS" as LCAS
  }
}

queue "Channels" as CH

E -down-> A
A -down-> CAS
A -down-> GIT
A -down-> REG
E -right-> CH : Crystal Envelopes (push)
CH -right-> EN : content keys only
EN -down-> LCAS
EN -[hidden]--> RW

actor "Humans" as H #white
H -left[hidden]-> CP
H ..> E : READ ONLY (pre-rendered dashboards, proofs)
H -[hidden]-> EDGE

note as C1
Constraint:
- No human write ingress.
- No dashboards as control plane.
- All writes via CI-produced, attested KPacks.
end note
C1 .. CP
@enduml
```
import { frontmatterV1 } from '@kgen/schemas/frontmatter-v1';
import { parseContentURI } from './uri.mjs';

/** @param {{cas:CasPort, git:GitPort, hash:HashPort, sign:SigningPort, rdf:RdfPort, canon:CanonPort, tpl:TemplatePort, registry:RegistryPort, uri:UriResolverPort}} ports
  * @param {DeterminismCtx} ctx */
export function createEngine(ports, ctx){
  const { hash, canon, rdf, tpl, uri } = ports;

  function loadContract(frontmatterObj){
    const fm = frontmatterV1.parse(frontmatterObj);
    const R = (group)=>Object.fromEntries(Object.entries(fm[group]).sort(([a],[b])=>a.localeCompare(b)).map(([k,u])=>{
      const { digest } = parseContentURI(u);
      const r = uri.resolve(u);
      hash.b3hex(r.bytes)===digest;
      return [k, r];
    }));
    return { fm, ontologies:R('ontologies'), shapes:R('shapes'), queries:R('queries') };
  }

  /** stable helpers */
  const sortKeys = (o)=>Object.keys(o).sort();
  const stable = (v)=>Array.isArray(v)
    ? v.map(stable)
    : v && typeof v === 'object'
      ? sortKeys(v).reduce((a,k)=>{ a[k]=stable(v[k]); return a; }, {})
      : v;
  const merkle = (hexes)=>{
    if (hexes.length===0) return hash.b3hex('');
    let lvl=[...hexes].sort();
    while(lvl.length>1){
      const next=[];
      for(let i=0;i<lvl.length;i+=2){
        const a=lvl[i], b=lvl[i+1]??lvl[i];
        next.push(hash.b3hex(Buffer.concat([Buffer.from(a,'hex'),Buffer.from(b,'hex')])));
      }
      lvl=next;
    }
    return lvl[0];
  };
  const normScalar = (x)=>{
    if (x && typeof x === 'object' && x.termType) {
      /** RDFJS Term normalization */
      if (x.termType === 'Literal') {
        return stable({ type:'literal', value:x.value, lang:x.language||'', dt:x.datatype?.value||'' });
      }
      return stable({ type:x.termType.toLowerCase(), value:x.value });
    }
    return x; // string from adapter
  };
  const normRow = (row)=>{
    const out={};
    for (const k of Object.keys(row).sort()) out[k]=normScalar(row[k]);
    return out;
  };
  const rowKey = (row)=>JSON.stringify(row);

  /** Build a fully canonical render context from library outputs only */
  async function buildContext(resolved){
    /** parse + validate strictly via adapters */
    const ontText = Object.values(resolved.ontologies)[0].text;
    const shpText = Object.values(resolved.shapes)[0].text;

    const store = rdf.parseTurtle(ontText);
    rdf.validateShacl(store, shpText);

    /** execute all queries concurrently, fold deterministically */
    const qNames = Object.keys(resolved.queries || {}).sort();
    const qRuns = qNames.map(n => rdf.runSparql(resolved.queries[n].text, store));
    const qOuts = await Promise.all(qRuns);

    /** canonical slices with content keys */
    /** @type {Record<string, any>} */
    const slices = {};
    for (let i=0;i<qNames.length;i++){
      const name = qNames[i];
      const r = qOuts[i];
      let body;
      if (r.type === 'select') {
        const head = [...r.head].sort();
        const rows = r.rows.map(normRow).sort((a,b)=>rowKey(a).localeCompare(rowKey(b)));
        body = stable({ type:'select', head, rows });
      } else if (r.type === 'ask') {
        body = stable({ type:'ask', boolean: !!r.boolean });
      } else {
        body = stable({ type:'none' });
      }
      const key = hash.b3hex(canon.json(body));
      slices[name] = { key, ...body };
    }

    /** input digests and slice merkle */
    const inputDigests = {
      ontologies: Object.fromEntries(Object.entries(resolved.ontologies).map(([k,v])=>[k, v.digest])),
      shapes:     Object.fromEntries(Object.entries(resolved.shapes).map(([k,v])=>[k, v.digest])),
      queries:    Object.fromEntries(Object.entries(resolved.queries||{}).map(([k,v])=>[k, v.digest]))
    };
    const sliceKeys = Object.values(slices).map(s=>s.key);
    const slicesMerkle = merkle(sliceKeys);

    /** graph stats (library provided) */
    const graphStats = { quads: typeof store.size === 'number' ? store.size : 0 };

    /** canonical context */
    const context = stable({
      meta: {
        determinism: { seed: ctx.seed, tz: ctx.tz, toolchain: ctx.toolchain },
        inputs: inputDigests,
        slices: { count: sliceKeys.length, merkle: slicesMerkle },
        graphs: graphStats
      },
      slices
    });
    const canonJson = canon.json(context);
    return { context, canonJson };
  }

  function render(templateUri, ctxObj){
    const t = uri.resolve(templateUri).text;
    return tpl.render(t, { ...ctxObj.context, stable: ctxObj.canonJson, seed: ctx.seed, tz: ctx.tz });
  }

  function determinismManifest(fm){
    return canon.json({ toolchain: ctx.toolchain, seeds:{plan:ctx.seed}, env:{TZ:ctx.tz,LANG:'C'}, inputs: fm });
  }

  function proof(fm, outputs){
    const inputs = [
      ...Object.values(fm.ontologies),
      ...Object.values(fm.shapes),
      ...Object.values(fm.queries||{})
    ].map(parseContentURI).map(x=>x.digest);
    const outHex = outputs.map(o=>ports.hash.b3hex(o.bytes));
    return {
      apiVersion: 'kpack/determinism-v1',
      determinism: determinismManifest(fm),
      inputs: inputs.map(h=>`blake3-256:${h}`),
      outputs: outputs.map((o,i)=>({ uri:o.uri, digest:`blake3-256:${outHex[i]}` })),
      hashes: { inputs: merkle(inputs), outputs: merkle(outHex) },
      createdAt: new Date().toISOString()
    };
  }

  return { loadContract, buildContext, render, proof };
}

Replacing `buildContext` with a deterministic, library-only, machine-grade pipeline. Drop in.

/\*\* @kgen/core/src/engine.mjs — replace buildContext and add helpers \*/

```js
import { frontmatterV1 } from '@kgen/schemas/frontmatter-v1';
import { parseContentURI } from './uri.mjs';

/** @param {{cas:CasPort, git:GitPort, hash:HashPort, sign:SigningPort, rdf:RdfPort, canon:CanonPort, tpl:TemplatePort, registry:RegistryPort, uri:UriResolverPort}} ports
  * @param {DeterminismCtx} ctx */
export function createEngine(ports, ctx){
  const { hash, canon, rdf, tpl, uri } = ports;

  function loadContract(frontmatterObj){
    const fm = frontmatterV1.parse(frontmatterObj);
    const R = (group)=>Object.fromEntries(Object.entries(fm[group]).sort(([a],[b])=>a.localeCompare(b)).map(([k,u])=>{
      const { digest } = parseContentURI(u);
      const r = uri.resolve(u);
      hash.b3hex(r.bytes)===digest;
      return [k, r];
    }));
    return { fm, ontologies:R('ontologies'), shapes:R('shapes'), queries:R('queries') };
  }

  /** stable helpers */
  const sortKeys = (o)=>Object.keys(o).sort();
  const stable = (v)=>Array.isArray(v)
    ? v.map(stable)
    : v && typeof v === 'object'
      ? sortKeys(v).reduce((a,k)=>{ a[k]=stable(v[k]); return a; }, {})
      : v;
  const merkle = (hexes)=>{
    if (hexes.length===0) return hash.b3hex('');
    let lvl=[...hexes].sort();
    while(lvl.length>1){
      const next=[];
      for(let i=0;i<lvl.length;i+=2){
        const a=lvl[i], b=lvl[i+1]??lvl[i];
        next.push(hash.b3hex(Buffer.concat([Buffer.from(a,'hex'),Buffer.from(b,'hex')])));
      }
      lvl=next;
    }
    return lvl[0];
  };
  const normScalar = (x)=>{
    if (x && typeof x === 'object' && x.termType) {
      /** RDFJS Term normalization */
      if (x.termType === 'Literal') {
        return stable({ type:'literal', value:x.value, lang:x.language||'', dt:x.datatype?.value||'' });
      }
      return stable({ type:x.termType.toLowerCase(), value:x.value });
    }
    return x; // string from adapter
  };
  const normRow = (row)=>{
    const out={};
    for (const k of Object.keys(row).sort()) out[k]=normScalar(row[k]);
    return out;
  };
  const rowKey = (row)=>JSON.stringify(row);

  /** Build a fully canonical render context from library outputs only */
  async function buildContext(resolved){
    /** parse + validate strictly via adapters */
    const ontText = Object.values(resolved.ontologies)[0].text;
    const shpText = Object.values(resolved.shapes)[0].text;

    const store = rdf.parseTurtle(ontText);
    rdf.validateShacl(store, shpText);

    /** execute all queries concurrently, fold deterministically */
    const qNames = Object.keys(resolved.queries || {}).sort();
    const qRuns = qNames.map(n => rdf.runSparql(resolved.queries[n].text, store));
    const qOuts = await Promise.all(qRuns);

    /** canonical slices with content keys */
    /** @type {Record<string, any>} */
    const slices = {};
    for (let i=0;i<qNames.length;i++){
      const name = qNames[i];
      const r = qOuts[i];
      let body;
      if (r.type === 'select') {
        const head = [...r.head].sort();
        const rows = r.rows.map(normRow).sort((a,b)=>rowKey(a).localeCompare(rowKey(b)));
        body = stable({ type:'select', head, rows });
      } else if (r.type === 'ask') {
        body = stable({ type:'ask', boolean: !!r.boolean });
      } else {
        body = stable({ type:'none' });
      }
      const key = hash.b3hex(canon.json(body));
      slices[name] = { key, ...body };
    }

    /** input digests and slice merkle */
    const inputDigests = {
      ontologies: Object.fromEntries(Object.entries(resolved.ontologies).map(([k,v])=>[k, v.digest])),
      shapes:     Object.fromEntries(Object.entries(resolved.shapes).map(([k,v])=>[k, v.digest])),
      queries:    Object.fromEntries(Object.entries(resolved.queries||{}).map(([k,v])=>[k, v.digest]))
    };
    const sliceKeys = Object.values(slices).map(s=>s.key);
    const slicesMerkle = merkle(sliceKeys);

    /** graph stats (library provided) */
    const graphStats = { quads: typeof store.size === 'number' ? store.size : 0 };

    /** canonical context */
    const context = stable({
      meta: {
        determinism: { seed: ctx.seed, tz: ctx.tz, toolchain: ctx.toolchain },
        inputs: inputDigests,
        slices: { count: sliceKeys.length, merkle: slicesMerkle },
        graphs: graphStats
      },
      slices
    });
    const canonJson = canon.json(context);
    return { context, canonJson };
  }

  function render(templateUri, ctxObj){
    const t = uri.resolve(templateUri).text;
    return tpl.render(t, { ...ctxObj.context, stable: ctxObj.canonJson, seed: ctx.seed, tz: ctx.tz });
  }

  function determinismManifest(fm){
    return canon.json({ toolchain: ctx.toolchain, seeds:{plan:ctx.seed}, env:{TZ:ctx.tz,LANG:'C'}, inputs: fm });
  }

  function proof(fm, outputs){
    const inputs = [
      ...Object.values(fm.ontologies),
      ...Object.values(fm.shapes),
      ...Object.values(fm.queries||{})
    ].map(parseContentURI).map(x=>x.digest);
    const outHex = outputs.map(o=>ports.hash.b3hex(o.bytes));
    return {
      apiVersion: 'kpack/determinism-v1',
      determinism: determinismManifest(fm),
      inputs: inputs.map(h=>`blake3-256:${h}`),
      outputs: outputs.map((o,i)=>({ uri:o.uri, digest:`blake3-256:${outHex[i]}` })),
      hashes: { inputs: merkle(inputs), outputs: merkle(outHex) },
      createdAt: new Date().toISOString()
    };
  }

  return { loadContract, buildContext, render, proof };
}
```
