/**
 * Base Repository - Common database operations
 * Provides CRUD operations and query helpers
 */

import { Db, Collection, Filter, UpdateFilter, FindOptions, WithId, Document, ObjectId, OptionalUnlessRequiredId } from 'mongodb';
import { withTimeout, TIMEOUT_CONFIG } from '../../utils/timeout-config';

export abstract class BaseRepository<T extends Document> {
  protected collection: Collection<T>;
  protected collectionName: string;

  constructor(db: Db, collectionName: string) {
    this.collection = db.collection<T>(collectionName);
    this.collectionName = collectionName;
  }

  /**
   * Find one document by filter
   */
  async findOne(filter: Filter<T>, options?: FindOptions<T>): Promise<WithId<T> | null> {
    return await withTimeout(
      this.collection.findOne(filter, options),
      TIMEOUT_CONFIG.MONGODB_QUERY,
      `MongoDB findOne: ${this.collectionName}`
    );
  }

  /**
   * Find multiple documents
   */
  async findMany(filter: Filter<T>, options?: FindOptions<T>): Promise<WithId<T>[]> {
    return await withTimeout(
      this.collection.find(filter, options).toArray(),
      TIMEOUT_CONFIG.MONGODB_QUERY,
      `MongoDB findMany: ${this.collectionName}`
    );
  }

  /**
   * Find by ID
   */
  async findById(id: string): Promise<WithId<T> | null> {
    const objectId = ObjectId.isValid(id) ? new ObjectId(id) : id;
    return await this.collection.findOne({ _id: objectId } as Filter<T>);
  }

  /**
   * Insert one document
   */
  async insertOne(document: Omit<T, '_id'>): Promise<string> {
    const result = await withTimeout(
      this.collection.insertOne(document as unknown as OptionalUnlessRequiredId<T>),
      TIMEOUT_CONFIG.MONGODB_WRITE,
      `MongoDB insertOne: ${this.collectionName}`
    );
    return result.insertedId.toString();
  }

  /**
   * Insert multiple documents
   */
  async insertMany(documents: Omit<T, '_id'>[]): Promise<string[]> {
    const result = await withTimeout(
      this.collection.insertMany(documents as unknown as readonly OptionalUnlessRequiredId<T>[]),
      TIMEOUT_CONFIG.MONGODB_WRITE,
      `MongoDB insertMany: ${this.collectionName}`
    );
    return Object.values(result.insertedIds).map(id => id.toString());
  }

  /**
   * Update one document
   */
  async updateOne(filter: Filter<T>, update: UpdateFilter<T>): Promise<boolean> {
    const result = await withTimeout(
      this.collection.updateOne(filter, update),
      TIMEOUT_CONFIG.MONGODB_WRITE,
      `MongoDB updateOne: ${this.collectionName}`
    );
    return result.modifiedCount > 0;
  }

  /**
   * Update by ID
   */
  async updateById(id: string, update: UpdateFilter<T>): Promise<boolean> {
    const objectId = ObjectId.isValid(id) ? new ObjectId(id) : id;
    return await this.updateOne({ _id: objectId } as Filter<T>, update);
  }

  /**
   * Upsert (insert or update)
   */
  async upsert(filter: Filter<T>, document: Partial<T>): Promise<string> {
    const result = await withTimeout(
      this.collection.findOneAndUpdate(
        filter,
        { $set: document as Partial<T> },
        { upsert: true, returnDocument: 'after' }
      ),
      TIMEOUT_CONFIG.MONGODB_WRITE,
      `MongoDB upsert: ${this.collectionName}`
    );
    return result?._id?.toString() || '';
  }

  /**
   * Delete one document
   */
  async deleteOne(filter: Filter<T>): Promise<boolean> {
    const result = await withTimeout(
      this.collection.deleteOne(filter),
      TIMEOUT_CONFIG.MONGODB_WRITE,
      `MongoDB deleteOne: ${this.collectionName}`
    );
    return result.deletedCount > 0;
  }

  /**
   * Delete by ID
   */
  async deleteById(id: string): Promise<boolean> {
    const objectId = ObjectId.isValid(id) ? new ObjectId(id) : id;
    return await this.deleteOne({ _id: objectId } as Filter<T>);
  }

  /**
   * Count documents
   */
  async count(filter: Filter<T>): Promise<number> {
    return await withTimeout(
      this.collection.countDocuments(filter),
      TIMEOUT_CONFIG.MONGODB_QUERY,
      `MongoDB count: ${this.collectionName}`
    );
  }

  /**
   * Check if document exists
   */
  async exists(filter: Filter<T>): Promise<boolean> {
    const count = await this.collection.countDocuments(filter, { limit: 1 });
    return count > 0;
  }

  /**
   * Get collection instance (for advanced operations)
   */
  getCollection(): Collection<T> {
    return this.collection;
  }
}

