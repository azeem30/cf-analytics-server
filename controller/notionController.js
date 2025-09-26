const express = require("express");
const { getPages, parsePagesIntoRecords, computeDailyStatistics, computeProblemStatistics, computeTabularData } = require("../service/notionService");

const router = express.Router();

const notion_token = process.env.NOTION_TOKEN;
const database_id = process.env.DATABASE_ID;

const headers = {
    "Authorization": `Bearer ${notion_token}`,
    "Content-Type": "application/json",
    "Notion-Version": "2022-06-28"
};

router.get("/", async (req, res) => {
    try {
        const url = `https://api.notion.com/v1/databases/${database_id}/query`;
        const pages = await getPages(url, headers);
        const records = parsePagesIntoRecords(pages);
        const { averageProblemsDaily, practiceDuration } = computeDailyStatistics(records);
        const { problemsSolved, average } = computeProblemStatistics(records);
        const tabularData = computeTabularData(problemsSolved, average);

        const response = {
            averageProblemsDaily,
            practiceDuration,
            problemsSolved,
            average,
            tabularData
        };

        res.status(200).json({ "data": response });
    }
    catch (error) {
        res.status(500).json({ "error": `${error.message}` });
    }
});

module.exports = router;