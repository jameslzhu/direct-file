import { createRequire } from 'node:module';
import type { CollectionFactory } from '../../direct-file/df-client/js-factgraph-scala/src/typings/Collections.js';
import type { DigestMetaWrapper } from '../../direct-file/df-client/js-factgraph-scala/src/typings/DigestMetaWrapper.js';
import type {
  DigestNodeWrapper,
  DigestNodeWrapperFactory,
} from '../../direct-file/df-client/js-factgraph-scala/src/typings/DigestNodeWrapper.js';
import type { EmailAddress } from '../../direct-file/df-client/js-factgraph-scala/src/typings/EmailAddress.js';
import type {
  FactDictionaryConfig,
  FactDictionaryFactory,
} from '../../direct-file/df-client/js-factgraph-scala/src/typings/FactDictionary.js';
import type { GraphFactory } from '../../direct-file/df-client/js-factgraph-scala/src/typings/FactGraph.js';
import type { Persister } from '../../direct-file/df-client/js-factgraph-scala/src/typings/Persister.js';
import type { TinFactory } from '../../direct-file/df-client/js-factgraph-scala/src/typings/Tin.js';

export type { ConcretePath } from '../../direct-file/df-client/js-factgraph-scala/src/typings/ConcretePath.js';
export type { FactDictionary } from '../../direct-file/df-client/js-factgraph-scala/src/typings/FactDictionary.js';
export type { FactGraph } from '../../direct-file/df-client/js-factgraph-scala/src/typings/FactGraph.js';

const require = createRequire(import.meta.url);

export const sfg = require('../../direct-file/df-client/js-factgraph-scala/src/main.js') as {
  CollectionFactory: typeof CollectionFactory;
  convertCollectionToArray: (collection: unknown) => string[];
  DigestMetaWrapper: typeof DigestMetaWrapper;
  DigestNodeWrapper: typeof DigestNodeWrapper;
  DigestNodeWrapperFactory: typeof DigestNodeWrapperFactory;
  EmailAddress: typeof EmailAddress;
  FactDictionaryConfig: typeof FactDictionaryConfig;
  FactDictionaryFactory: typeof FactDictionaryFactory;
  GraphFactory: typeof GraphFactory;
  JSPersister: typeof Persister;
  scalaListToJsArray: (list: unknown) => unknown[];
  TinFactory: typeof TinFactory;
};
