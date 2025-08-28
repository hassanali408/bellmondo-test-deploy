// Quick test script for Twilio and OpenAI integration
const TwilioService = require('./services/twilioService').TwilioService;
const OpenAIService = require('./services/openaiService').OpenAIService;

async function testServices() {
  console.log('Testing Twilio configuration...');
  
  const hasCredentials = !!(
    process.env.TWILIO_ACCOUNT_SID && 
    process.env.TWILIO_AUTH_TOKEN && 
    process.env.TWILIO_PHONE_NUMBER && 
    process.env.TWILIO_WHATSAPP_NUMBER
  );

  console.log('Twilio configured:', hasCredentials);
  console.log('OpenAI configured:', !!process.env.OPENAI_API_KEY);

  if (process.env.OPENAI_API_KEY) {
    console.log('\nTesting OpenAI service...');
    try {
      const response = await OpenAIService.processMessage({
        message: 'What sessions are available today?',
        userId: 'test-user',
        conversationType: 'web_text',
        context: {
          user: {
            id: 'test-user',
            name: 'Test User'
          }
        }
      });
      
      console.log('OpenAI Response:', response.content);
      console.log('Token usage:', response.usage);
    } catch (error) {
      console.error('OpenAI test failed:', error.message);
    }
  }
}

testServices().catch(console.error);