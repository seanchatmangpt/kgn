# KGN v2.0 Multi-Tenant Isolation Specification (DfLSS)

**Design for Lean Six Sigma - Multi-Tenant Architecture**

---

## Overview

Multi-tenancy in KGN v2.0 enables enterprise customers to isolate projects and configurations per organization/department while sharing infrastructure.

**Design Principle:** Defense-in-depth with logical AND physical isolation

---

## Tenant Isolation Model

### Logical Isolation (Application Layer)

**Tenant Context:**
```javascript
// Every request carries tenant context
const context = {
  tenantId: 'acme-corp',
  userId: 'user-123',
  projectId: 'financial-reporting',
  permissions: ['read', 'write', 'admin']
};

// Access control enforced at every query
async function queryProject(context, projectId) {
  if (context.tenantId !== projectId.tenantId) {
    throw new Error('Access denied: Cross-tenant access');
  }
  // Query only if tenant matches
}
```

**Tenant-Scoped Resources:**
- Projects (isolated by tenant_id)
- Ontologies (isolated by tenant_id)
- Artifacts (isolated by tenant_id)
- Knowledge packages (tenant-specific versions)
- Audit logs (tenant-scoped)

### Physical Isolation (Database Layer)

**Row-Level Security (RLS):**
```sql
-- Enable RLS on all tables
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE ontologies ENABLE ROW LEVEL SECURITY;
ALTER TABLE artifacts ENABLE ROW LEVEL SECURITY;

-- Policy: Users see only their tenant's data
CREATE POLICY tenant_isolation ON projects
  USING (tenant_id = current_user_tenant_id());

-- Prevent tenant_id column modification
CREATE POLICY prevent_tenant_change ON projects
  WITH CHECK (tenant_id = current_tenant_id());
```

**Isolated Caching:**
```javascript
// Cache keys include tenant_id
const cacheKey = `${tenantId}:${projectId}:${objectHash}`;
```

---

## Tenant Lifecycle

### Tenant Provisioning

```
Request Tenant Creation
  ↓
Verify Authorization
  ↓
Create Tenant Record (UUID)
  ↓
Initialize Tenant Schema (RLS policies)
  ↓
Create Default Project
  ↓
Assign Default RBAC Roles
  ↓
Return Tenant ID + Credentials
```

### Tenant Configuration

```javascript
{
  "id": "acme-corp",
  "name": "Acme Corporation",
  "tier": "enterprise",
  "features": {
    "multiTenant": true,
    "graphql": true,
    "knowledgePackages": true,
    "advancedReasoning": true,
    "otel": true
  },
  "limits": {
    "projects": 100,
    "usersPerProject": 500,
    "apiCallsPerMonth": 10000000,
    "storageGB": 1000
  },
  "createdAt": "2025-12-03T00:00:00Z"
}
```

### Tenant Deprovisioning

```
Request Tenant Deletion
  ↓
Verify Authorization (admin only)
  ↓
Export Audit Trail
  ↓
Delete All Tenant Data
  ↓
Delete Tenant Record
  ↓
Confirm Deletion
```

---

## RBAC (Role-Based Access Control)

### Roles

**Project Owner:**
- Create/edit/delete projects
- Manage team members
- Configure integrations
- View audit logs

**Team Lead:**
- Create/edit/delete artifacts
- Run queries
- Publish knowledge packages
- View reports

**Contributor:**
- Create/edit artifacts
- Run queries
- Contribute to packages

**Viewer:**
- Read-only access
- View reports
- View audit logs

### Permissions Matrix

| Resource | Owner | Lead | Contributor | Viewer |
|----------|-------|------|-------------|--------|
| Create Project | ✓ | - | - | - |
| Edit Project | ✓ | - | - | - |
| Delete Project | ✓ | - | - | - |
| Create Artifact | ✓ | ✓ | ✓ | - |
| Edit Artifact | ✓ | ✓ | ✓ | - |
| Delete Artifact | ✓ | ✓ | - | - |
| Query Data | ✓ | ✓ | ✓ | ✓ |
| View Audit Log | ✓ | ✓ | - | ✓ |
| Manage Members | ✓ | - | - | - |

---

## Audit & Compliance

### Audit Trail

**Logged Events:**
- Tenant created/deleted
- Project created/modified/deleted
- Data queried (query plan + user)
- Access denied (attempts)
- Configuration changes
- Role assignments

**Format:**
```json
{
  "timestamp": "2025-12-03T12:34:56Z",
  "tenantId": "acme-corp",
  "projectId": "financial-reporting",
  "userId": "user-123",
  "action": "QUERY_EXECUTED",
  "resource": "acme-corp:financial-reporting:ledger",
  "result": "SUCCESS",
  "details": {
    "query": "SELECT * WHERE amount > 1000",
    "resultCount": 42
  }
}
```

### Compliance

**Data Residency:**
- Configurable per tenant
- EU/US/APAC storage options
- No cross-region data movement without consent

**Data Retention:**
- Audit logs: 7 years (regulatory requirement)
- Deleted projects: 30-day hold before purge
- Backups: 1 year retention

**Encryption:**
- In-transit: TLS 1.3 mandatory
- At-rest: AES-256 encryption
- Key management: Per-tenant key derivation

---

## Determinism in Multi-Tenant Context

### Determinism Proof Per Tenant

```
Tenant A Determinism Proof:
  Input hash: e3b0c44...
  Output hash: 5d41402...
  Proof timestamp: 2025-12-03T12:34:56Z
  PASS: Output reproducible

Tenant B Determinism Proof:
  Input hash: 2c26b46...
  Output hash: 61e9c06...
  Proof timestamp: 2025-12-03T12:34:56Z
  PASS: Output reproducible

# Tenants have independent determinism guarantees
```

### Cross-Tenant Leakage Prevention

**Test Case:**
```javascript
// Run identical workflow on Tenant A and Tenant B
// Verify: No data leakage between tenants
// Verify: Each tenant's determinism unaffected

const resultA1 = await kgn.tenant('tenant-a').generateArtifact(...);
const resultB1 = await kgn.tenant('tenant-b').generateArtifact(...);
const resultA2 = await kgn.tenant('tenant-a').generateArtifact(...);

assert(resultA1 === resultA2, 'Tenant A determinism maintained');
assert(resultA1 !== resultB1, 'Different inputs = different outputs');
```

---

## Multi-Tenant Performance

### Expected Performance

**Baseline (v1.1.0, single tenant):**
- 16.8M triples/second
- 98% cache hit rate

**v2.0 Projections (with multi-tenancy overhead):**
- 10M triples/second (per tenant)
- 90% cache hit rate
- Regression acceptable for enterprise features

### Performance Validation

**Load Test Scenario:**
```
Create 10 concurrent tenants
Each running queries continuously
Measure:
  - Throughput per tenant
  - Cache hit rate per tenant
  - Latency p50/p99
  - Memory per tenant
  - CPU utilization
```

---

## Integration with Other v2.0 Features

### Multi-Tenant + GraphQL

```graphql
# Tenant A's GraphQL endpoint
POST /tenants/tenant-a/graphql

# Schema automatically includes tenant-specific types
type Query {
  projects: [Project!]!  # Only Tenant A's projects
  artifacts: [Artifact!]!  # Only Tenant A's artifacts
}
```

### Multi-Tenant + Knowledge Packages

```javascript
// Per-tenant knowledge package library
GET /tenants/tenant-a/packages
GET /tenants/tenant-b/packages

// Different orgs can have private packages
tenant-a/packages/financial-ontology (private to Tenant A)
tenant-b/packages/healthcare-ontology (private to Tenant B)
```

### Multi-Tenant + OTEL

```
Metrics tagged with tenant_id
  kgn.queries{tenant_id="tenant-a"}
  kgn.queries{tenant_id="tenant-b"}

Traces include tenant context
  Span attributes: tenant_id, project_id, user_id

Logs are tenant-scoped
  Log stream: /tenants/tenant-a/logs
  Log stream: /tenants/tenant-b/logs
```

---

## Testing Strategy

### Unit Tests
- Tenant isolation at data access layer
- RBAC permission checking
- Audit log recording

### BDD Tests
- Feature: Multi-tenant project isolation
- Feature: Cross-tenant access prevention
- Feature: Tenant-scoped data queries

### Integration Tests
- End-to-end multi-tenant workflow
- 10 concurrent tenants with independent operations
- Verification of no data leakage

### Security Tests
- Attempt cross-tenant access (should fail)
- Attempt permission escalation (should fail)
- Attempt audit log tampering (should fail)

---

## Deployment Considerations

### Schema Migration

```sql
-- Add tenant_id to existing tables
ALTER TABLE projects ADD COLUMN tenant_id UUID;

-- Populate tenant_id (single-tenant migration)
UPDATE projects SET tenant_id = <default-tenant-uuid>;

-- Add constraints
ALTER TABLE projects
  ADD CONSTRAINT projects_tenant_fk
  FOREIGN KEY (tenant_id) REFERENCES tenants(id);

-- Enable RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON projects
  USING (tenant_id = current_user_tenant_id());
```

### Connection Pooling

```javascript
// Per-tenant connection pool
const pools = new Map();

function getPool(tenantId) {
  if (!pools.has(tenantId)) {
    pools.set(tenantId, new Pool({
      ...config,
      // Tenant-specific settings
      maxConnections: 20
    }));
  }
  return pools.get(tenantId);
}
```

---

## Monitoring & Alerting

### Key Metrics

**Per-Tenant:**
- Queries/sec
- Avg latency (ms)
- Cache hit rate (%)
- Storage used (GB)
- Active users

**System:**
- Total throughput across all tenants
- Cross-tenant data leakage (should be 0)
- Unauthorized access attempts
- Tenant count

### Alerts

**Critical:**
- Cross-tenant data access detected
- Unauthorized permission escalation
- Audit log tampering detected

**Warning:**
- Tenant approaching storage limit
- Unexpected latency increase
- Cache hit rate drop below 85%

