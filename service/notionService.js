async function getPages(url, headers) {
    let pages = [];
    let payload = { page_size: 300 };

    while(true) {
        try {
            const response = await fetch(url, {
                method: "POST",
                headers: headers,
                body: JSON.stringify(payload)
            });
            if(!response.ok) {
                throw new Error(`HTTP Error! status: ${response.status}`);
            }
            const data = await response.json();
            pages = pages.concat(data.results);
            if(!data.has_more) {
                break;
            }
            payload.start_cursor = data.next_cursor;
        }
        catch(error) {
            throw new Error(`Failed to fetch: ${error.message}`);
        }
    }

    return pages;
}

function parsePagesIntoRecords(pages) {
    const records = pages.map(page => {
            const properties = page.properties;
            const record = {};

            try {
                for (const [propName, propValue] of Object.entries(properties)) {
                    const propType = propValue.type;
                    try {
                        switch (propType) {
                            case 'title':
                                record[propName] = propValue.title?.length > 0 ? propValue.title[0].plain_text : '';
                                break;
                            case 'rich_text':
                                record[propName] = propValue.rich_text?.length > 0 ? propValue.rich_text[0].plain_text : '';
                                break;
                            case 'number':
                                record[propName] = propValue.number ?? 0;
                                break;
                            case 'checkbox':
                                record[propName] = propValue.checkbox ?? false;
                                break;
                            case 'date':
                                record[propName] = propValue.date?.start || '';
                                break;
                            case 'select':
                                record[propName] = propValue.select?.name || '';
                                break;
                            case 'multi_select':
                                record[propName] = propValue.multi_select?.map(item => item.name).join(', ') || '';
                                break;
                            default:
                                record[propName] = ''; 
                        }
                    } 
                    catch (propError) {
                        console.warn(`Error parsing property ${propName} in page ${page.id}: ${propError.message}`);
                        record[propName] = ''; 
                    }
                }

                return record;
            } 
            catch (error) {
                console.warn(`Error processing page ${page.id}: ${error.message}`);
                return null;
            }
        }).filter(record => record !== null); 

        return records;
}


function computeDailyStatistics(records) {
    const dates = records.map(record => new Date(record.Date).toISOString().split("T")[0]);
    const dailyCounts = {};

    dates.forEach(date => {
        dailyCounts[date] = (dailyCounts[date] || 0) + 1;
    });

    const dailyCountsArray = Object.values(dailyCounts);
    const averageProblemsDaily = dailyCountsArray.length > 0 
        ? dailyCountsArray.reduce((a, b) => a + b, 0) / dailyCountsArray.length 
        : 0;

    const sortedDates = Object.keys(dailyCounts).sort();
    const timeDifference = sortedDates.length > 1
        ? (new Date(sortedDates[sortedDates.length - 1]) - new Date(sortedDates[0])) / (1000 * 60 * 60 * 24) - 29
        : 0;
    
    return { averageProblemsDaily: averageProblemsDaily.toFixed(2), practiceDuration: Math.round(timeDifference) };
}

function computeProblemStatistics(records) {
    const problemsSolved = {};

    records.forEach(record => {
        const rating = record.Rating;
        const solvedByEditorial = record["Solved By Editorial"] === "Yes" ? "Yes" : "No";
        if(!problemsSolved[rating]) {
            problemsSolved[rating] = { Yes: 0, No: 0 };
        }
        problemsSolved[rating][solvedByEditorial]++;
    });

    const average = {};
    for(const [rating, solvedByEditorial] of Object.entries(problemsSolved)) {
        const totalProblems = solvedByEditorial.Yes + solvedByEditorial.No;
        if(totalProblems > 0) {
            average[rating] = {
                Yes: Math.round((solvedByEditorial.Yes / totalProblems) * 10000) / 100,
                No: Math.round((solvedByEditorial.No / totalProblems) * 10000) / 100
            };
        }
    }

    return {problemsSolved, average};
}

function computeTabularData(problemsSolved, average) {
    const tableData = [];
    let totalProblems = 0;
    const myselfPercentages = [];
    const editorialPercentages = [];

    for(const [rating, solvedByEditorial] of Object.entries(average)) {
        const totalProblemsSolved = problemsSolved[rating].Yes + problemsSolved[rating].No;
        totalProblems += totalProblemsSolved;
        myselfPercentages.push(solvedByEditorial.No);
        editorialPercentages.push(solvedByEditorial.Yes);

        tableData.push({
            rating,
            totalProblemsSolved,
            myselfPercentage: `${solvedByEditorial.No}%`,
            editorialPercentage: `${solvedByEditorial.Yes}%`
        });
    }

    if(tableData.length > 0) {
        const averageMyself = myselfPercentages.reduce((a, b) => a + b, 0) / myselfPercentages.length;
        const averageEditorial = editorialPercentages.reduce((a, b) => a + b, 0) / editorialPercentages.length;
        tableData.push({
            rating: "Total",
            totalProblemsSolved: totalProblems,
            myselfPercentage: `${averageMyself.toFixed(2)}%`,
            editorialPercentage: `${averageEditorial.toFixed(2)}%`
        });
    }

    return tableData;
}

module.exports = { 
    getPages, 
    parsePagesIntoRecords,
    computeDailyStatistics,
    computeProblemStatistics, 
    computeTabularData 
};