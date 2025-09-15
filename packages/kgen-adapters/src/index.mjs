import { FsCasAdapter } from './fs-cas.mjs';
import { UriResolverAdapter } from './uri-resolver.mjs';
import { N3RdfAdapter } from './n3-rdf.mjs';
import { NunjucksTemplateAdapter } from './tpl-nunjucks.mjs';
import { Blake3HashAdapter } from './hash.mjs';
import { CanonAdapter } from './canon.mjs';
import { IsomorphicGitAdapter } from './git.mjs';
import { PacoteRegistryAdapter } from './registry.mjs';
import { SigstoreAdapter } from './signing.mjs';

export {
  FsCasAdapter,
  UriResolverAdapter,
  N3RdfAdapter,
  NunjucksTemplateAdapter,
  Blake3HashAdapter,
  CanonAdapter,
  IsomorphicGitAdapter,
  PacoteRegistryAdapter,
  SigstoreAdapter
};

export function createAdapterSuite() {
  const hash = new Blake3HashAdapter();
  return {
    cas: new FsCasAdapter({ hash }),
    uri: new UriResolverAdapter(),
    rdf: new N3RdfAdapter(),
    tpl: new NunjucksTemplateAdapter(),
    hash,
    canon: new CanonAdapter(),
    git: new IsomorphicGitAdapter(),
    registry: new PacoteRegistryAdapter(),
    sign: new SigstoreAdapter()
  };
}
