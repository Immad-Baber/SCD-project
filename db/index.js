require('dotenv').config();
const { MongoClient } = require('mongodb');
const vaultEvents = require('../events');
const fs = require('fs');
const path = require('path');

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nodevault';
const client = new MongoClient(uri);
let db;

async function connectDB() {
  if (!db) {
    await client.connect();
    db = client.db();
    console.log('Connected to MongoDB');
  }
  return db;
}

async function getCollection() {
  const database = await connectDB();
  return database.collection('records');
}

// Auto backup function (still works!)
async function createBackup() {
  const coll = await getCollection();
  const data = await coll.find({}).toArray();
  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.T]/g, '-').slice(0, 19);
  const backupDir = path.join(__dirname, '..', 'backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir);
  const backupFile = path.join(backupDir, `backup_${timestamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(data, null, 2));
  console.log(`Auto backup created: backup_${timestamp}.json`);
}

// CRUD Operations
async function addRecord({ name, value }) {
  if (!name || !value) throw new Error('Name and value required');
  const coll = await getCollection();
  const newRecord = { id: Date.now(), name: name.trim(), value: value.trim() };
  await coll.insertOne(newRecord);
  vaultEvents.emit('recordAdded', newRecord);
  await createBackup();
  return newRecord;
}

async function listRecords() {
  const coll = await getCollection();
  return await coll.find({}).toArray();
}

async function updateRecord(id, newName, newValue) {
  const coll = await getCollection();
  const result = await coll.updateOne(
    { id: Number(id) },
    { $set: { name: newName.trim(), value: newValue.trim() } }
  );
  if (result.matchedCount === 0) return null;
  const updated = await coll.findOne({ id: Number(id) });
  vaultEvents.emit('recordUpdated', updated);
  await createBackup();
  return updated;
}

async function deleteRecord(id) {
  const coll = await getCollection();
  const record = await coll.findOne({ id: Number(id) });
  if (!record) return null;
  await coll.deleteOne({ id: Number(id) });
  vaultEvents.emit('recordDeleted', record);
  await createBackup();
  return record;
}

async function searchRecords(keyword) {
  const coll = await getCollection();
  const lower = keyword.toLowerCase();
  return await coll.find({
    $or: [
      { name: { $regex: lower, $options: 'i' } },
      { id: { $eq: isNaN(keyword) ? 0 : Number(keyword) } }
    ]
  }).toArray();
}

async function getSortedRecords(field = 'name', order = 'asc') {
  const coll = await getCollection();
  const sortObj = field === 'date' ? { id: order === 'asc' ? 1 : -1 } : { name: order === 'asc' ? 1 : -1 };
  return await coll.find({}).sort(sortObj).toArray();
}

async function exportToTxt() {
  const records = await listRecords();
  const now = new Date();
  let content = `NodeVault Export (MongoDB)\n`;
  content += `Exported on: ${now.toLocaleString()}\n`;
  content += `Total Records: ${records.length}\n`;
  content += `Database: nodevault\n`;
  content += '='.repeat(40) + '\n\n';

  if (records.length === 0) {
    content += 'No records found.\n';
  } else {
    records.forEach((r, i) => {
      const date = new Date(r.id).toLocaleString();
      content += `${i + 1}. ID: ${r.id}\n   Name: ${r.name}\n   Value: ${r.value}\n   Created: ${date}\n\n`;
    });
  }
  fs.writeFileSync('export.txt', content);
  console.log('Data exported successfully to export.txt');
}

async function showStats() {
  const records = await listRecords();
  if (records.length === 0) {
    console.log('Vault is empty.');
    return;
  }

  const ids = records.map(r => r.id);
  const earliest = new Date(Math.min(...ids));
  const latest = new Date(Math.max(...ids));
  const longest = records.reduce((a, b) => a.name.length > b.name.length ? a : b);

  console.log(`Vault Statistics (MongoDB):
--------------------------
Total Records: ${records.length}
Last Backup: ${new Date().toLocaleString()}
Longest Name: ${longest.name} (${longest.name.length} characters)
Earliest Record: ${earliest.toLocaleDateString()}
Latest Record: ${latest.toLocaleDateString()}`);
}

module.exports = {
  addRecord,
  listRecords,
  updateRecord,
  deleteRecord,
  searchRecords,
  getSortedRecords,
  exportToTxt,
  showStats
};
