const fs = require("fs");
const path = require("path");

const dbPath = path.join(__dirname, "../database/database.json");

function loadDB() {
    if (!fs.existsSync(dbPath)) {
        fs.mkdirSync(path.dirname(dbPath), { recursive: true });

        fs.writeFileSync(dbPath, JSON.stringify({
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
        }, null, 2));
    }

    return JSON.parse(fs.readFileSync(dbPath, "utf8"));
}

function saveDB(data) {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

function getBalance(userId) {
    const db = loadDB();

    if (!db.users[userId]) {
        db.users[userId] = { money: 0 };
        saveDB(db);
    }

    return db.users[userId].money;
}

function addMoney(userId, amount) {
    const db = loadDB();

    if (!db.users[userId]) {
        db.users[userId] = { money: 0 };
    }

    db.users[userId].money += amount;
    saveDB(db);
}

module.exports = {
    loadDB,
    saveDB,
    getBalance,
    addMoney
};
