import { createAssistantApp } from './app.js';

const port = Number(process.env.PORT || 3005);
const app = createAssistantApp();

app.listen(port, () => {
  console.log(`AI Study Assistant running at http://localhost:${port}`);
});
