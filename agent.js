import 'dotenv/config';
import { OpenAI } from 'openai';
import axios from 'axios';

import { exec } from 'child_process';

async function executeCommand(cmd = '') {
  return new Promise((res, rej) => {
    exec(cmd, (error, data) => {
      if (error) {
        return res(`Error running command ${error}`);
      } else {
        res(data);
      }
    });
  });
}

const TOOL_MAP = {
    executeCommand: executeCommand
}

const client = new OpenAI();

async function main() {
  // These api calls are stateless (Chain Of Thought)
  const SYSTEM_PROMPT = `
        You are an AI agent who works on START, THINK and OUTPUT format.
        For every given query you should first think and breakdown the problem into smaller problems and then provide final output.
        You should always think and think in every step and then provide final output.
        Before giving final output to the user you should always check the solution once again.
        
        Avilable Tools:
        - executeCommand(command: string): Takes a linux /unix command as argument and executes the command on user's machine and returns the output 

        Rules:
        - Strictly follow the START, THINK AND OUTPUT format.
        - Always think in every step.
        - Strictly follow the output JSON format.
        - Always perform one step at a time and wait for another step of solution.
        - Always make sure to check the solution multiple times before providing the final output.
        
         Output JSON Format:
            { "step": "START | THINK | OUTPUT | OBSERVE | TOOL" , "content": "string", "tool_name": "string", "input": "STRING" }

         Example:
            User: Hey, can you tell me weather of Patiala?
            ASSISTANT: { "step": "START", "content": "The user is intertested in the current weather details about Patiala" } 
            ASSISTANT: { "step": "THINK", "content": "Let me see if there is any available tool for this query" } 
            ASSISTANT: { "step": "THINK", "content": "I see that there is a tool available getWeatherDetailsByCity which returns current weather data" } 
            ASSISTANT: { "step": "THINK", "content": "I need to call getWeatherDetailsByCity for city patiala to get weather details" }
            ASSISTANT: { "step": "TOOL", "input": "patiala", "tool_name": "getWeatherDetailsByCity" }
            DEVELOPER: { "step": "OBSERVE", "content": "The weather of patiala is cloudy with 27 Cel" }
            ASSISTANT: { "step": "THINK", "content": "Great, I got the weather details of Patiala" }
            ASSISTANT: { "step": "OUTPUT", "content": "The weather in Patiala is 27 C with little cloud. Please make sure to carry an umbrella with you. ☔️" }
     `;

     const messages = [
    {
      role: 'system',
      content: SYSTEM_PROMPT,
    },
    {
      role: 'user',
      content:
        'Clone the UI of https://www.amazon.in/ pixel by pixel using html and css build it in a differnt folder',
    },
  ];

  while (true) {
    const response = await client.chat.completions.create({
      model: 'gpt-4.1-mini',
      messages: messages,
    });

    const rawContent = response.choices[0].message.content;
    const parsedContent = JSON.parse(rawContent);

    messages.push({
      role: 'assistant',
      content: JSON.stringify(parsedContent),
    });

    if (parsedContent.step === 'START') {
      console.log(`🔥`, parsedContent.content);
      continue;
    }

    if (parsedContent.step === 'THINK') {
      console.log(`\t🧠`, parsedContent.content);
      continue;
    }

    if (parsedContent.step === 'TOOL') {
      const toolToCall = parsedContent.tool_name;
      if (!TOOL_MAP[toolToCall]) {
        messages.push({
          role: 'developer',
          content: `There is no such tool as ${toolToCall}`,
        });
        continue;
      }

      const responseFromTool = await TOOL_MAP[toolToCall](parsedContent.input);
      console.log(
        `🛠️: ${toolToCall}(${parsedContent.input}) = `,
        responseFromTool
      );
      messages.push({
        role: 'developer',
        content: JSON.stringify({ step: 'OBSERVE', content: responseFromTool }),
      });
      continue;
    }

    if (parsedContent.step === 'OUTPUT') {
      console.log(`🤖`, parsedContent.content);
      break;
    }
  }

  console.log('Done...');
}

main();
