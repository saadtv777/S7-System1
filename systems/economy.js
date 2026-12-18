const fs = require("fs");
const path = require("path");

const dbPath = path.join(__dirname, "../database/database.json");

const defaultDB = {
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

function loadDB() {
    if (!fs.existsSync(dbPath)) {
        fs.mkdirSync(path.dirname(dbPath), { recursive: true });
        fs.writeFileSync(dbPath, JSON.stringify(defaultDB, null, 2));
    }

    const data = JSON.parse(fs.readFileSync(dbPath, "utf8"));

    data.users ||= {};
    data.transactions ||= {};
    data.loans ||= {};
    data.settings ||= defaultDB.settings;

    return data;
}

async function saveDB(data) {
    await fs.promises.writeFile(
        dbPath,
        JSON.stringify(data, null, 2)
    );

    try {
        const { updateDatabase } = require("../github");
        await updateDatabase(data);
    } catch (error) {
        console.error("GitHub Sync Error:", error.message);
    }
}

function getBalance(userId) {
    const db = loadDB();
    return db.users[userId]?.money || 0;
}

async function addMoney(userId, amount) {
    if (!Number.isSafeInteger(amount)) {
        throw new Error("Invalid amount");
    }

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
