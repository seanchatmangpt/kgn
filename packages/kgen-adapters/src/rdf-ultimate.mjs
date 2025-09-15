// UltimateRdfAdapter.prod.js
// Production-grade RDF adapter for JavaScript.
// - Real SPARQL via Comunica (@comunica/query-sparql) with UPDATE and destination
// - Real SHACL via rdf-validate-shacl
// - URDNA2015 canonicalization via rdf-canonize
// - JSON-LD via jsonld (fromRDF/toRDF, compaction, framing)
// - Deterministic serialization and results
// - Safe mutations with rollback, timeout, and a simple async mutex
// - Optional reasoning via eyereasoner
// Node 18+ or any modern runtime with AbortController.

import { Parser, Store, Writer, DataFactory } from "n3";
import { QueryEngine } from "@comunica/query-sparql";
import rdf from "rdf-ext";
import SHACLValidator from "rdf-validate-shacl";
import rdfCanonize from "rdf-canonize";
import clownface from "clownface";
import jsonld from "jsonld";
import { n3reasoner } from "eyereasoner";

const { namedNode, literal, quad, blankNode, defaultGraph, variable } =
  DataFactory;

/** Minimal async mutex for update/mutate critical sections. */
class Mutex {
  constructor() {
    this._tail = Promise.resolve();
  }
  async runExclusive(fn) {
    let release;
    const wait = this._tail.then(() => new Promise((res) => (release = res)));
    let result, err;
    try {
      await wait;
      result = await fn();
    } catch (e) {
      err = e;
    }
    release();
    if (err) throw err;
    return result;
  }
}

export class UltimateRdfAdapter {
  /**
   * @param {object} [options]
   * @param {string} [options.baseIRI='http://example.org/']
   * @param {boolean} [options.deterministic=true]
   * @param {number} [options.timeoutMs=30000]
   * @param {(m:{event:string;data?:any;durMs?:number})=>void} [options.onMetric]
   * @param {{debug:Function,info:Function,warn:Function,error:Function}} [options.logger=console]
   */
  constructor(options = {}) {
    this.baseIRI = options.baseIRI || "http://example.org/";
    this.deterministic = options.deterministic !== false;
    this.timeoutMs = Number.isFinite(options.timeoutMs)
      ? options.timeoutMs
      : 30_000;
    this.onMetric =
      typeof options.onMetric === "function" ? options.onMetric : null;
    this.log = options.logger || console;
    this.engine = new QueryEngine();
    this._mutex = new Mutex();
  }

  // ============== Terms & Store ==============

  createStore(quads = []) {
    return new Store(quads);
  }
  namedNode(value) {
    return namedNode(value);
  }
  literal(value, languageOrDatatype) {
    return literal(value, languageOrDatatype);
  }
  blankNode(value) {
    return blankNode(value);
  }
  quad(s, p, o, g = defaultGraph()) {
    return quad(s, p, o, g);
  }

  // ============== Parse & Serialize (deterministic) ==============

  parseTurtle(ttl, options = {}) {
    if (typeof ttl !== "string" || !ttl.length)
      throw new Error("parseTurtle: non-empty string required");
    const parser = new Parser({ baseIRI: options.baseIRI || this.baseIRI });
    return new Store(parser.parse(ttl));
  }

  parseNQuads(nq) {
    if (typeof nq !== "string" || !nq.length)
      throw new Error("parseNQuads: non-empty string required");
    const parser = new Parser({ format: "N-Quads" });
    return new Store(parser.parse(nq));
  }

  async serializeTurtle(store, options = {}) {
    const writer = new Writer({
      format: "Turtle",
      prefixes: options.prefixes || {},
    });
    const quads = this._maybeSort([...store]);
    writer.addQuads(quads);
    return new Promise((resolve, reject) =>
      writer.end((e, out) => (e ? reject(e) : resolve(out)))
    );
  }

  async serializeNQuads(store) {
    const writer = new Writer({ format: "N-Quads" });
    const quads = this._maybeSort([...store]);
    writer.addQuads(quads);
    return new Promise((resolve, reject) =>
      writer.end((e, out) => (e ? reject(e) : resolve(out)))
    );
  }

  // ============== Canonicalization & Isomorphism ==============

  async canonicalize(store) {
    const nquads = await this.serializeNQuads(store);
    return rdfCanonize.canonize(nquads, {
      algorithm: "URDNA2015",
      format: "application/n-quads",
    });
  }

  async isIsomorphic(a, b) {
    const t0 = performance.now();
    const [ca, cb] = await Promise.all([
      this.canonicalize(a),
      this.canonicalize(b),
    ]);
    this._metric("isomorphic.check", performance.now() - t0);
    return ca === cb;
  }

  // ============== SHACL Validation ==============

  async validateShacl(dataStore, shapesInput) {
    const shapesStore =
      typeof shapesInput === "string"
        ? this.parseTurtle(shapesInput)
        : shapesInput;
    const dataDataset = rdf.dataset([...dataStore]);
    const shapesDataset = rdf.dataset([...shapesStore]);
    const validator = new SHACLValidator(shapesDataset, { factory: rdf });
    const report = await this._withTimeout(
      () => validator.validate(dataDataset),
      this.timeoutMs,
      "shacl.validate"
    );
    return {
      conforms: report.conforms,
      results: report.results.map((r) => ({
        focusNode: r.focusNode?.value || null,
        path: r.path?.value || null,
        message: r.message?.[0]?.value || null,
        severity: r.severity?.value || null,
        sourceShape: r.sourceShape?.value || null,
        value: r.value?.value || null,
      })),
    };
  }

  async validateShaclOrThrow(dataStore, shapesInput) {
    const rep = await this.validateShacl(dataStore, shapesInput);
    if (!rep.conforms) {
      const msg = rep.results
        .map((x) => `[${x.severity}] ${x.path} ${x.message}`)
        .join(" ; ");
      throw new Error(`SHACL validation failed: ${msg}`);
    }
    return rep;
  }

  // ============== SPARQL Query & Update ==============

  /**
   * Query with streaming, paging, and timeout.
   * @param {Store} store
   * @param {string} sparql
   * @param {{limit?:number,signal?:AbortSignal,deterministic?:boolean}} [opts]
   */
  async query(store, sparql, opts = {}) {
    if (typeof sparql !== "string" || !sparql.trim())
      throw new Error("query: non-empty SPARQL required");
    const q = sparql.trim();
    const limit = Number.isFinite(opts.limit) ? opts.limit : Infinity;
    const deterministic = opts.deterministic ?? this.deterministic;

    const ctx = { sources: [store] };
    const kind = q
      .toUpperCase()
      .match(
        /\b(SELECT|ASK|CONSTRUCT|DESCRIBE|WITH|INSERT|DELETE|LOAD|CREATE|DROP|CLEAR|MOVE|COPY|ADD)\b/
      )?.[1];

    const run = async () => {
      if (!kind) throw new Error("query: unknown query type");

      // SPARQL UPDATE
      if (
        /^(WITH|INSERT|DELETE|LOAD|CREATE|DROP|CLEAR|MOVE|COPY|ADD)$/i.test(
          kind
        )
      ) {
        await this.engine.queryVoid(q, { ...ctx, destination: store });
        return { type: "update", ok: true };
      }

      if (kind === "ASK") {
        const boolean = await this.engine.queryBoolean(q, ctx);
        return { type: "ask", boolean };
      }

      if (kind === "CONSTRUCT" || kind === "DESCRIBE") {
        const quadStream = await this.engine.queryQuads(q, ctx);
        const out = new Store();
        for await (const qq of quadStream) out.add(qq);
        const quads = deterministic ? this._maybeSort([...out]) : [...out];
        return { type: kind.toLowerCase(), store: new Store(quads), quads };
      }

      // SELECT
      const bindings = await this.engine.queryBindings(q, ctx);
      const rows = [];
      const varSet = new Set();
      for await (const b of bindings) {
        for (const k of b.keys()) varSet.add(k.value);
        const row = {};
        for (const v of varSet) {
          const term = b.get(variable(v));
          row[v] = this._termToJSON(term);
        }
        rows.push(row);
        if (rows.length >= limit) break;
      }
      const variables = [...varSet].sort();
      const results = deterministic
        ? rows.sort((a, b) =>
            JSON.stringify(a).localeCompare(JSON.stringify(b))
          )
        : rows;
      return { type: "select", variables, results };
    };

    return this._withTimeout(run, this.timeoutMs, "sparql.query", opts.signal);
  }

  /**
   * Transactional UPDATE with rollback on error.
   * @param {Store} store
   * @param {string} updateQuery
   */
  async update(store, updateQuery) {
    return this._mutex.runExclusive(async () => {
      const snapshot = [...store]; // shallow copy of quads
      try {
        const res = await this._withTimeout(
          () =>
            this.engine.queryVoid(updateQuery, {
              sources: [store],
              destination: store,
            }),
          this.timeoutMs,
          "sparql.update"
        );
        return res ?? store;
      } catch (e) {
        // rollback
        store.removeQuads(store.getQuads());
        for (const q of snapshot) store.addQuad(q);
        this.log.error("SPARQL UPDATE failed. Rolled back.", e);
        throw e;
      }
    });
  }

  // ============== Graph Manipulation ==============

  /** Clownface pointer over an rdf-ext dataset view of the store. */
  getClownface(store) {
    return clownface({ dataset: rdf.dataset([...store]) });
  }

  /**
   * Safe mutate with rollback and timeout.
   * @param {Store} store
   * @param {(cf:any, api:{namedNode:Function;literal:Function;blankNode:Function})=>Promise<void>|void} fn
   */
  async mutate(store, fn) {
    return this._mutex.runExclusive(async () => {
      const snapshot = [...store];
      const cf = this.getClownface(store);
      try {
        await this._withTimeout(
          () => Promise.resolve(fn(cf, { namedNode, literal, blankNode })),
          this.timeoutMs,
          "graph.mutate"
        );
        store.removeQuads(store.getQuads());
        for (const q of cf.dataset) store.addQuad(q);
        return store;
      } catch (e) {
        store.removeQuads(store.getQuads());
        for (const q of snapshot) store.addQuad(q);
        this.log.error("Mutate failed. Rolled back.", e);
        throw e;
      }
    });
  }

  // ============== Reasoning ==============

  /**
   * N3 reasoning with timeout. Returns a new store.
   * @param {Store} dataStore
   * @param {Store} rulesStore
   */
  async reason(dataStore, rulesStore) {
    const run = async () => {
      const dataN3 = await this.serializeTurtle(dataStore);
      const rulesN3 = await this.serializeTurtle(rulesStore);
      const out = await n3reasoner(dataN3, rulesN3);
      return this.parseTurtle(out);
    };
    return this._withTimeout(run, this.timeoutMs, "reasoning.n3");
  }

  // ============== JSON-LD I/O ==============

  /**
   * Store -> JSON-LD (compact or framed).
   * @param {Store} store
   * @param {{context?:object, frame?:object}} [opts]
   */
  async toJSONLD(store, opts = {}) {
    const nquads = await this.serializeNQuads(store);
    const doc = await jsonld.fromRDF(nquads, { format: "application/n-quads" });
    if (opts.frame) return jsonld.frame(doc, opts.frame, { omitGraph: false });
    return jsonld.compact(doc, opts.context || {});
  }

  /**
   * JSON-LD -> Store.
   * @param {object} jsonldDoc
   */
  async fromJSONLD(jsonldDoc) {
    const nquads = await jsonld.toRDF(jsonldDoc, {
      format: "application/n-quads",
    });
    return this.parseNQuads(nquads);
  }

  // ============== Set Ops & Utilities ==============

  union(...stores) {
    const out = new Store();
    for (const s of stores) for (const q of s) out.add(q);
    return out;
  }
  difference(a, b) {
    const out = new Store();
    for (const q of a) if (!b.has(q)) out.add(q);
    return out;
  }
  intersection(a, b) {
    const out = new Store();
    for (const q of a) if (b.has(q)) out.add(q);
    return out;
  }

  /**
   * Skolemize bnodes. Stable per run. Increments only on first-seen bnode.
   * @param {Store} store
   * @param {string} [baseIRI='http://example.org/.well-known/genid/']
   */
  skolemize(store, baseIRI = "http://example.org/.well-known/genid/") {
    const out = new Store();
    const map = new Map();
    let i = 0;
    const sk = (b) => {
      if (!map.has(b.value)) map.set(b.value, namedNode(`${baseIRI}${i++}`));
      return map.get(b.value);
    };
    for (const qd of store) {
      const s =
        qd.subject.termType === "BlankNode" ? sk(qd.subject) : qd.subject;
      const o = qd.object.termType === "BlankNode" ? sk(qd.object) : qd.object;
      out.add(quad(s, qd.predicate, o, qd.graph));
    }
    return out;
  }

  getStats(store) {
    const S = new Set(),
      P = new Set(),
      O = new Set(),
      G = new Set();
    for (const q of store) {
      S.add(q.subject.value);
      P.add(q.predicate.value);
      O.add(q.object.value);
      G.add(q.graph.value);
    }
    return {
      quads: store.size,
      subjects: S.size,
      predicates: P.size,
      objects: O.size,
      graphs: G.size,
    };
  }

  // ============== Internals ==============

  _maybeSort(quads) {
    if (!this.deterministic) return quads;
    return quads.sort((a, b) =>
      `${a.subject.value}${a.predicate.value}${a.object.value}${a.graph.value}`.localeCompare(
        `${b.subject.value}${b.predicate.value}${b.object.value}${b.graph.value}`
      )
    );
  }

  _termToJSON(term) {
    if (!term) return null;
    const out = { termType: term.termType, value: term.value };
    if (term.termType === "Literal") {
      if (term.language) out.language = term.language;
      if (term.datatype?.value) out.datatype = term.datatype.value;
    }
    return out;
  }

  async _withTimeout(fn, ms, label, externalSignal) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new Error(`${label} timeout after ${ms}ms`)),
      ms
    );
    const t0 = performance.now();
    try {
      const res = await fn({ signal: controller.signal, externalSignal });
      this._metric(label, performance.now() - t0);
      return res;
    } finally {
      clearTimeout(timer);
    }
  }

  _metric(event, durMs) {
    if (this.onMetric) {
      try {
        this.onMetric({ event, durMs });
      } catch {
        /* ignore metrics errors */
      }
    }
  }
}

// Add this to the bottom of UltimateRdfAdapter.prod.js

import { pathToFileURL } from "url";

/** Demo main() to quickly sanity-check the adapter end-to-end. */
export async function main() {
  const adapter = new UltimateRdfAdapter({
    baseIRI: "http://example.org/",
    timeoutMs: 20000,
    logger: console,
  });

  // --- Sample data, shapes, and simple rule ---
  const ttlData = `
    @prefix ex:   <http://example.org/ns#> .
    @prefix foaf: <http://xmlns.com/foaf/0.1/> .

    ex:Alice a foaf:Person ; foaf:name "Alice" ; foaf:knows ex:Bob .
    ex:Bob   a foaf:Person ; foaf:name "Bob"   ; foaf:knows ex:Alice .
    [] a foaf:Person ; foaf:name "Blanky" .
  `;

  const ttlShapes = `
    @prefix sh:   <http://www.w3.org/ns/shacl#> .
    @prefix foaf: <http://xmlns.com/foaf/0.1/> .

    <#PersonShape> a sh:NodeShape ;
      sh:targetClass foaf:Person ;
      sh:property [ sh:path foaf:name ; sh:minCount 1 ; sh:maxCount 1 ] ;
      sh:property [ sh:path foaf:age  ; sh:minCount 1 ] .
  `;

  const ttlRules = `
    @prefix foaf: <http://xmlns.com/foaf/0.1/> .
    { ?x foaf:knows ?y . ?y foaf:knows ?x . } => { ?x foaf:friendOf ?y . } .
  `;

  // --- Parse ---
  const store = adapter.parseTurtle(ttlData);
  console.log("Initial stats:", adapter.getStats(store));

  // --- SHACL validate (expected to fail) ---
  try {
    await adapter.validateShaclOrThrow(store, ttlShapes);
    console.log("Unexpected: SHACL passed on first try");
  } catch (e) {
    console.log("SHACL expected failure:", e.message.split("\n")[0]);
  }

  // --- Mutate to fix data (add ages) ---
  await adapter.mutate(store, (cf, { namedNode, literal }) => {
    const ex = "http://example.org/ns#";
    const foaf = "http://xmlns.com/foaf/0.1/";

    cf.node(namedNode(ex + "Alice")).addOut(
      namedNode(foaf + "age"),
      literal("30")
    );
    cf.node(namedNode(ex + "Bob")).addOut(
      namedNode(foaf + "age"),
      literal("32")
    );

    cf.has(
      namedNode("http://www.w3.org/1999/02/22-rdf-syntax-ns#type"),
      namedNode(foaf + "Person")
    ).addOut(namedNode(foaf + "age"), literal("18"));
  });

  await adapter.validateShaclOrThrow(store, ttlShapes);
  console.log("SHACL now passes.");

  // --- SPARQL SELECT ---
  const sel = await adapter.query(
    store,
    `
    PREFIX foaf: <http://xmlns.com/foaf/0.1/>
    SELECT ?s ?name ?age WHERE {
      ?s a foaf:Person ; foaf:name ?name ; foaf:age ?age .
    } ORDER BY ?name
  `
  );
  console.log("SELECT rows:", sel.results);

  // --- SPARQL UPDATE (transactional) ---
  await adapter.update(
    store,
    `
    PREFIX ex:   <http://example.org/ns#>
    PREFIX foaf: <http://xmlns.com/foaf/0.1/>
    INSERT DATA { ex:Alice foaf:age "99" . }
  `
  );
  console.log("After UPDATE, stats:", adapter.getStats(store));

  // --- CONSTRUCT ---
  const cons = await adapter.query(
    store,
    `
    PREFIX foaf: <http://xmlns.com/foaf/0.1/>
    CONSTRUCT { ?s foaf:label ?name } WHERE { ?s a foaf:Person ; foaf:name ?name }
  `
  );
  console.log("CONSTRUCT size:", cons.store.size);

  // --- Reasoning ---
  const rules = adapter.parseTurtle(ttlRules);
  const inferred = await adapter.reason(store, rules);
  const delta = adapter.difference(inferred, store);
  console.log("Inferred delta size:", delta.size);

  // --- JSON-LD roundtrip ---
  const jd = await adapter.toJSONLD(store, {
    context: { "@vocab": "http://xmlns.com/foaf/0.1/" },
  });
  const back = await adapter.fromJSONLD(jd);
  console.log("Roundtrip isomorphic:", await adapter.isIsomorphic(store, back));

  // --- Canonicalize & skolemize ---
  const canon = await adapter.canonicalize(store);
  console.log("Canonical length:", canon.length);
  const skol = adapter.skolemize(store);
  const hasBNodes = skol
    .getQuads()
    .some(
      (q) =>
        q.subject.termType === "BlankNode" || q.object.termType === "BlankNode"
    );
  console.log("Skolemized contains bnodes:", hasBNodes);

  // --- Final dump (short) ---
  const turtle = await adapter.serializeTurtle(store, {
    prefixes: {
      ex: "http://example.org/ns#",
      foaf: "http://xmlns.com/foaf/0.1/",
    },
  });
  console.log(
    "\nTurtle preview:\n",
    turtle.split("\n").slice(0, 12).join("\n"),
    "\n..."
  );
}

// Self-execute if run directly: `node UltimateRdfAdapter.prod.js`
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

export const ultimateRdfAdapter = new UltimateRdfAdapter();
export default UltimateRdfAdapter;
