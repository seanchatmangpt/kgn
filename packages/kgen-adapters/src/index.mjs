import { FsCasAdapter } from './fs-cas.mjs';
import { UriResolverAdapter } from './uri-resolver.mjs';
import { N3RdfAdapter } from './n3-rdf.mjs';
import { NunjucksTemplateAdapter } from './tpl-nunjucks.mjs';
import { Blake3HashAdapter } from './hash.mjs';
import { CanonAdapter } from './canon.mjs';
import { IsomorphicGitAdapter } from './git.mjs';
import { PacoteRegistryAdapter } from './registry.mjs';
import { SigstoreAdapter } from './signing.mjs';
import { CsvParseAdapter } from './csv-parse.mjs';

export {
  FsCasAdapter,
  UriResolverAdapter,
  N3RdfAdapter,
  NunjucksTemplateAdapter,
  Blake3HashAdapter,
  CanonAdapter,
  IsomorphicGitAdapter,
  PacoteRegistryAdapter,
  SigstoreAdapter,
  CsvParseAdapter
};

export function createAdapterSuite() {
  const hash = new Blake3HashAdapter();
  const cas = new FsCasAdapter({ hash });

  return {
    cas,
    uri: new UriResolverAdapter({ cas }), // Pass CAS to URI resolver
    rdf: new N3RdfAdapter(),
    tpl: new NunjucksTemplateAdapter(),
    hash,
    canon: new CanonAdapter(),
    git: new IsomorphicGitAdapter(),
    registry: new PacoteRegistryAdapter(),
    sign: new SigstoreAdapter(),
    csv: new CsvParseAdapter()
  };
}
