require("dotenv").config();
const express = require("express");
const cors = require("cors");
const notionController = require("./controller/notionController");

const app = express();
const port = process.env.PORT;

app.use(cors());
app.use(express.json());

app.use("/api", notionController);

app.listen(port, () => {
    console.log(`Server listening on port: ${port}`);
});

