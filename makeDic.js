import fs from 'fs';

const ifdic = Object.keys(JSON.parse(fs.readFileSync('./data/ifdex.json', 'utf8'))).join('\n');

fs.writeFile('./data/names.dic', ifdic, (err) => {
  if (err) throw err;
  console.log('Done');
});