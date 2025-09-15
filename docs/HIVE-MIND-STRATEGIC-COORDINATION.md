# KGEN Hive Mind Strategic Coordination Guide

**Mission:** Pass E2E Tests with New Engine Architecture
**Status:** CRITICAL - Engine Transformation Requires Immediate Attention
**Priority:** P0 - System Architecture Mismatch

## Strategic Overview for Hive Mind Agents

### Current System State Analysis

**ENGINE STATUS:**
- ✅ New ports & adapters architecture implemented
- ❌ RDF processing deliberately simplified/disabled
- ❌ E2E tests using mixed legacy/new patterns
- ❌ Financial reporting requires full RDF capabilities (currently disabled)

**CRITICAL FINDING:**
The engine has been intentionally simplified in `packages/kgen-core/src/engine/engine.mjs` lines 86-99. Complex SPARQL/RDF processing is commented out, causing a fundamental mismatch between:
- Advanced financial reporting capabilities (commits 17d79c8, fc55c73)
- Simplified engine implementation (for testing stability)

## Agent-Specific Strategic Directives

### 🎯 PRODUCTION-VALIDATOR Agent
**Mission:** Validate engine integration and identify gaps
**Priority Actions:**
1. Test new `createEngine()` vs legacy `makeKgen()` patterns
2. Validate port adapter implementations against contracts
3. Identify which e2e tests fail due to simplified RDF processing
4. Create validation matrix for engine capabilities vs test requirements

### 🧠 CODE-ANALYZER Agent
**Mission:** Deep code analysis of engine transformation
**Priority Actions:**
1. Analyze the commented-out RDF processing code (lines 86-99 in engine.mjs)
2. Identify dependencies for re-enabling full RDF capabilities
3. Map all usages of legacy vs new engine patterns
4. Create migration plan for remaining legacy code

### 🔧 SMART-AGENT Agent
**Mission:** Adaptive problem-solving for engine integration
**Priority Actions:**
1. Design strategy for safely re-enabling RDF processing
2. Create fallback mechanisms for RDF processing failures
3. Propose incremental migration approach
4. Design testing strategy for complex engine features

### 🏗️ SYSTEM-ARCHITECT Agent (Current)
**Mission:** High-level system design and coordination
**Completed Analysis:** ✅ Architecture evolution documented
**Next Actions:**
1. Create detailed technical debt map
2. Design port adapter testing framework
3. Plan microservices decomposition strategy

### 🧪 TDD-LONDON-SWARM Agent
**Mission:** Test-driven development with London school patterns
**Priority Actions:**
1. Create BDD scenarios for new engine capabilities
2. Mock port adapters for isolated testing
3. Design outside-in testing approach for RDF pipeline
4. Create contract tests for adapter interfaces

### 🚀 PERFORMANCE-BENCHMARKER Agent
**Mission:** Performance analysis and optimization
**Priority Actions:**
1. Benchmark simplified vs full RDF processing
2. Identify performance bottlenecks in SPARQL execution
3. Design caching strategies for query results
4. Create performance test suite for engine operations

## Critical Technical Debt Map

### P0 - IMMEDIATE (Blocking E2E Tests)
1. **Engine Integration Gap:**
   - Location: `packages/kgen-cli/src/commands/artifact/generate.js`
   - Issue: Mixed usage of `createEngine()` and legacy patterns
   - Impact: E2E tests may use wrong engine

2. **RDF Processing Disabled:**
   - Location: `packages/kgen-core/src/engine/engine.mjs:86-99`
   - Issue: Complex SPARQL/RDF processing commented out
   - Impact: Financial reporting tests can't access full capabilities

3. **Port Adapter Validation:**
   - Location: Adapter implementations
   - Issue: No contract validation testing
   - Impact: Runtime failures possible

### P1 - HIGH (System Stability)
4. **BDD Test Alignment:**
   - Location: `tests/features/*.feature`
   - Issue: Features don't test new engine capabilities
   - Impact: Missing test coverage for critical paths

5. **Deterministic Context Generation:**
   - Location: Engine buildContext method
   - Issue: Simplified context may not match financial reporting needs
   - Impact: Generated artifacts may be inconsistent

### P2 - MEDIUM (Future Scalability)
6. **Microservices Preparation:**
   - Location: Port interface boundaries
   - Issue: Not optimized for distributed systems
   - Impact: Future scaling challenges

## Coordination Protocols for Hive Mind

### 🔄 Agent Handoff Protocol
1. **Status Updates:** Each agent must update status in shared memory
2. **Dependency Tracking:** Mark blockers for other agents
3. **Test Results:** Share actual test output, not claims of success
4. **Risk Escalation:** Escalate P0 issues immediately

### 📊 Success Metrics
- **Engine Integration:** 100% of CLI commands use new engine
- **RDF Processing:** Full SPARQL capabilities restored
- **E2E Tests:** All financial reporting tests pass
- **Performance:** No regression in artifact generation speed

### 🚨 Risk Mitigation
- **Fallback Strategy:** Keep legacy engine as backup
- **Incremental Rollout:** Enable RDF features one by one
- **Monitoring:** Track engine errors and performance metrics
- **Testing:** Validate each change with comprehensive test suite

## Memory Coordination Keys

Use these keys for hive mind memory sharing:

```
kgen/engine/status           - Current engine state
kgen/tests/failures          - Failed test cases with new engine
kgen/rdf/restoration         - Progress on RDF processing restoration
kgen/performance/benchmarks  - Performance comparison data
kgen/architecture/decisions  - ADR tracking for major decisions
```

## Immediate Action Items for Swarm

**Next 30 minutes:**
1. Production-validator: Run e2e test suite with new engine
2. Code-analyzer: Map all legacy engine usage
3. Smart-agent: Design RDF restoration strategy

**Next 2 hours:**
1. TDD-London-swarm: Create BDD scenarios for engine integration
2. Performance-benchmarker: Benchmark current vs target performance
3. System-architect: Create detailed migration roadmap

**Next 24 hours:**
1. Complete engine integration across all CLI commands
2. Restore RDF processing with test coverage
3. Validate all financial reporting workflows

## Architecture Decision Records (ADRs) Required

1. **ADR-001: Engine Architecture Migration Strategy**
   - Decision: Ports & adapters vs monolithic engine
   - Status: Approved, implementation 90% complete

2. **ADR-002: RDF Processing Simplification**
   - Decision: Temporarily disable complex RDF for stability
   - Status: Temporary, needs reversal plan

3. **ADR-003: Test Architecture Alignment**
   - Decision: How to align BDD tests with new engine
   - Status: Pending, requires agent coordination

4. **ADR-004: Performance vs Capability Trade-offs**
   - Decision: Balance between full RDF capabilities and performance
   - Status: Under analysis

## Success Scenario

**Target State:**
- All e2e tests pass with new engine
- Full RDF processing capabilities restored
- Financial reporting workflows demonstrate enterprise readiness
- No performance regression from legacy system
- Clean architecture with proper separation of concerns

**Validation:**
```bash
npm run test:cucumber  # All BDD scenarios pass
npm test              # All unit tests pass
npm run test:e2e      # All e2e tests pass
kgen artifact generate --graph examples/finance.ttl --template examples/board-report.njk
# Generates complex financial report with full RDF processing
```

The hive mind swarm has the architecture knowledge and technical capabilities to achieve this target state. Coordination and systematic execution of the strategic plan will ensure success.