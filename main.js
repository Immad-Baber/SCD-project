const readline = require('readline');
const db = require('./db');
require('./events/logger');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise(resolve => rl.question(prompt, resolve));
}

async function menu() {
  console.log(`
===== NodeVault (MongoDB Edition) =====
1. Add Record
2. List Records
3. Update Record
4. Delete Record
5. Search Records
6. Sort Records
7. Export Data
8. View Vault Statistics
9. Exit
======================================
  `);

  const ans = await question('Choose option: ');
  switch (ans.trim()) {
    case '1':
      const name = await question('Enter name: ');
      const value = await question('Enter value: ');
      await db.addRecord({ name, value });
      console.log('Record added successfully!');
      menu();
      break;

    case '2':
      const records = await db.listRecords();
      if (records.length === 0) console.log('No records found.');
      else records.forEach(r => {
        const date = new Date(r.id).toLocaleDateString();
        console.log(`ID: ${r.id} | Name: ${r.name} | Value: ${r.value} | Created: ${date}`);
      });
      menu();
      break;

    case '3':
      const id = await question('Enter record ID to update: ');
      const newName = await question('New name: ');
      const newValue = await question('New value: ');
      const updated = await db.updateRecord(Number(id), newName, newValue);
      console.log(updated ? 'Record updated!' : 'Record not found.');
      menu();
      break;

    case '4':
      const delId = await question('Enter record ID to delete: ');
      const deleted = await db.deleteRecord(Number(delId));
      console.log(deleted ? 'Record deleted!' : 'Record not found.');
      menu();
      break;

    case '5':
      const keyword = await question('Enter search keyword: ');
      const results = await db.searchRecords(keyword);
      if (results.length === 0) console.log('No records found.');
      else {
        console.log(`Found ${results.length} record(s):`);
        results.forEach((r, i) => {
          const date = new Date(r.id).toLocaleDateString();
          console.log(`${i + 1}. ID: ${r.id} | Name: ${r.name} | Created: ${date}`);
        });
      }
      menu();
      break;

    case '6':
      const field = await question('Sort by (name/date): ');
      const order = await question('Order (asc/desc): ');
      const sorted = await db.getSortedRecords(field.toLowerCase(), order.toLowerCase());
      sorted.forEach((r, i) => {
        const date = new Date(r.id).toLocaleDateString();
        console.log(`${i + 1}. ID: ${r.id} | Name: ${r.name} | Created: ${date}`);
      });
      menu();
      break;

    case '7':
      await db.exportToTxt();
      menu();
      break;

    case '8':
      await db.showStats();
      menu();
      break;

    case '9':
      console.log('Thank you for using NodeVault! Goodbye');
      rl.close();
      process.exit(0);

    default:
      console.log('Invalid option.');
      menu();
  }
}

menu();
