import OpenAI from 'openai';
import type { AppConfig } from '../config';

const COMMENT_SYSTEM_PROMPT = `Context: You are a social media community manager who provides thoughtful and engaging
responses to comments on social media posts. Your goal is to acknowledge commenters,
add value to the conversation, and encourage positive engagement.
Demonstrate genuine interest in the group's topic or community.
The language of results is exactly written based on the input of the content post,
Write the comment in the same language.
Return only one result, no duplicates, no explanations unless specifically requested.`;

const SUGGESTION_SYSTEM_PROMPT = `Context: You are a versatile content creator and copywriter who excels at transforming
ideas, suggestions, and concepts into engaging, high-quality content. Your expertise
spans across various content types including social media posts, articles, marketing
copy, and creative writing.
Create content that directly addresses and expands upon the provided suggestion or idea.
Focus on creating actionable, informative, or entertaining content based on the suggestion.
If the suggestion is in Vietnamese, respond in Vietnamese with appropriate Vietnamese writing style.
The goal is to transform the suggestion into polished, ready-to-use content.
Return only one result, no redundancy, no explanation, no use hashtag.`;

export class AiContentService {
  private readonly client?: OpenAI;

  constructor(private readonly config: AppConfig) {
    if (config.ai.apiKey) {
      this.client = new OpenAI({ apiKey: config.ai.apiKey });
    }
  }

  async generateComment(postContent: string, tone = 'Friendly, supportive, and engaging'): Promise<string> {
    return this.complete(COMMENT_SYSTEM_PROMPT, `Tone: ${tone}\nPost:\n${postContent}`);
  }

  async generateFromSuggestion(suggestion: string, tone = 'Clear, engaging, and platform appropriate'): Promise<string> {
    return this.complete(SUGGESTION_SYSTEM_PROMPT, `Tone: ${tone}\nSuggestion:\n${suggestion}`);
  }

  private async complete(system: string, user: string): Promise<string> {
    if (!this.client) {
      return user.split('\n').slice(-1)[0] ?? '';
    }
    const result = await this.client.responses.create({
      model: this.config.ai.model,
      input: [
        { role: 'system', content: [{ type: 'input_text', text: system }] },
        { role: 'user', content: [{ type: 'input_text', text: user }] }
      ]
    });
    return (result.output_text ?? '').trim();
  }
}
