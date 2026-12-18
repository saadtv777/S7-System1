const { Octokit } = require("@octokit/rest");

const octokit = new Octokit({
    auth: process.env.GITHUB_TOKEN
});

const [owner, repo] = process.env.GITHUB_REPO.split("/");

async function updateDatabase(data) {
    const file = await octokit.repos.getContent({
        owner,
        repo,
        path: "database/database.json"
    });

    await octokit.repos.createOrUpdateFileContents({
        owner,
        repo,
        path: "database/database.json",
        message: "Update SAAD COINS database",
        sha: file.data.sha,
        content: Buffer.from(
            JSON.stringify(data, null, 2)
        ).toString("base64")
    });
}

module.exports = { updateDatabase };
