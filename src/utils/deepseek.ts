/**
 * DeepSeek API helper for generating crisp <=25-character trending Chinese study lines.
 * API key is strictly supplied by the user in their own browser (never hardcoded into public repos).
 */
export async function generatePaperSlipWithDeepSeek(
  apiKey: string,
  kind: 'wake' | 'soothe',
  contextHint?: string
): Promise<string | null> {
  const key = apiKey.trim();
  if (!key) return null;

  const systemPrompt =
    kind === 'wake'
      ? '你是一个专门骂醒拖延症、期末周摆烂大学生的毒舌损友。只输出1句当下中文互联网流行风格的狠话/热梗，一针见血、接地气、不带说教和AI味，严格控制在10到25个汉字以内，不要加引号、序号或多余解释。'
      : '你是一个懂ADHD与期末周焦虑的温柔好朋友。只输出1句当下中文互联网流行风格的真实安慰短句，克制走心、不油腻、不鸡汤、没有AI味，严格控制在12到25个汉字以内，不要加引号、序号或多余解释。';

  const userPrompt =
    kind === 'wake'
      ? `用户点开了「求骂我」纸团${contextHint ? `（${contextHint}）` : ''}，请立刻骂醒TA，25字以内。`
      : `用户点开了「我不得劲」纸团${contextHint ? `（${contextHint}）` : ''}，请温柔接住TA的情绪，25字以内。`;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 1.05,
        max_tokens: 60,
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = json.choices?.[0]?.message?.content?.trim();
    if (!raw) return null;

    // Strip quotes & newlines and enforce <= 28 chars cleanly
    const cleaned = raw.replace(/^["'“”「」『』]+|["'“”「」『』]+$/g, '').replace(/\s+/g, '');
    return cleaned.length > 30 ? `${cleaned.slice(0, 28)}。` : cleaned;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}
