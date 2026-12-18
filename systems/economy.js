const fs = require("fs");
const path = require("path");
const { updateDatabase } = require("../github");

const dbPath = path.join(__dirname, "../database/database.json");

function loadDB() {
    try {
        return JSON.parse(fs.readFileSync(dbPath, "utf8"));
    } catch (error) {
        return {
            users: {},
            transactions: {},
            loans: {},
            settings: {
                currency: "SAAD COINS",
                salary: 2000,
                tax: 1.5,
                minimumTransfer: 5,
                minimumLoan: 1000
            }
        };
    }
}

async function saveDB(data) {
    await fs.promises.writeFile(
        dbPath,
        JSON.stringify(data, null, 2)
    );

    await updateDatabase(data);
}

function getBalance(userId) {
    const db = loadDB();
    return db.users[userId]?.money || 0;
}

async function addMoney(userId, amount) {
    const db = loadDB();

    if (!db.users[userId]) {
        db.users[userId] = { money: 0 };
    }

    db.users[userId].money += amount;

    await saveDB(db);
}

module.exports = {
    loadDB,
    saveDB,
    getBalance,
    addMoney
};
