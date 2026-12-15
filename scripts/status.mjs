const ai=!!(process.env.KIMI_API_KEY||process.env.MOONSHOT_API_KEY)?.trim();
const search=!!process.env.TAVILY_API_KEY?.trim();
console.log('Kimi key        '+(ai?'Present':'Missing'));
console.log('Tavily key      '+(search?'Present':'Missing'));
console.log('Search          '+(ai&&search?'Live search configured':'Live search needs both keys'));
console.log('Gmail           '+(process.env.GOOGLE_CLIENT_ID?.trim()?'Client ID present':'Manual handoff'));
console.log('This checks settings only. It makes no paid requests.');
if(!ai||!search)console.log('Run npm run setup to add missing keys. Restart the server after changes.');
