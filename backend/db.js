const oracledb = require('oracledb');
require('dotenv').config();

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

async function getConnection() {
  return await oracledb.getConnection({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectString: process.env.DB_CONNECT_STRING
  });
}

async function fetchCursor(resultSet) {
  const rows = [];
  let row;
  while ((row = await resultSet.getRow())) {
    rows.push(row);
  }
  await resultSet.close();
  return rows;
}

module.exports = { getConnection, fetchCursor, oracledb };