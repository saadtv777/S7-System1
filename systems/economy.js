const fs = require("fs");
const path = require("path");

const dbPath = path.join(__dirname, "../database/database.json");

function loadDB() {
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
    getBalance,
    addMoney
};
