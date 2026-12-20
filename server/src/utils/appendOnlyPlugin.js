const writeOperations = [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'replaceOne',
  'findOneAndReplace',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
];

function appendOnlyPlugin(schema) {
  schema.pre('save', function preventDocumentUpdates() {
    if (!this.isNew) {
      throw new Error(`${this.constructor.modelName} records are append-only.`);
    }
  });

  schema.pre(writeOperations, function preventQueryWrites() {
    throw new Error(`${this.model.modelName} records are append-only.`);
  });
}

module.exports = appendOnlyPlugin;
