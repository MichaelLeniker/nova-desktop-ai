import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

let currentSpeechProcess: ReturnType<typeof spawn> | null = null;

export const stopSpeaking = (): void => {
  if (currentSpeechProcess) {
    try { currentSpeechProcess.kill(); } catch { /* ignore */ }
    currentSpeechProcess = null;
  }
};

const mathToSpeech = (text: string): string => {
  return text
    .replace(/\^(\d+)/g, ' to the power of $1')
    .replace(/(\w+)\/(\w+)/g, '$1 divided by $2')
    .replace(/\*\*/g, ' to the power of ')
    .replace(/\*/g, ' multiplied by ')
    .replace(/\bsqrt\b/g, 'square root of')
    .replace(/\bln\b/g, 'natural log of')
    .replace(/\bsin\b/g, 'sine of')
    .replace(/\bcos\b/g, 'cosine of')
    .replace(/\btan\b/g, 'tangent of')
    .replace(/∫/g, 'integral of')
    .replace(/\+ C\b/g, 'plus C')
    .replace(/\bdx\b/g, 'd x')
    .replace(/\bdy\b/g, 'd y');
};

export const speak = async (text: string): Promise<void> => {
  stopSpeaking();

  const cleanText = mathToSpeech(
    text
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/`(.*?)`/g, '$1')
      .replace(/\[.*?\]/g, '')
      .replace(/#{1,6}\s/g, '')
      .trim()
  );

  if (!cleanText) return;

  if (process.platform === 'darwin') {
    return new Promise((resolve, reject) => {
      currentSpeechProcess = spawn('/usr/bin/say', ['-v', 'Samantha', '-r', '175', cleanText]);
      currentSpeechProcess.on('close', (code) => {
        currentSpeechProcess = null;
        if (code === 0 || code === null) resolve();
        else reject(new Error(`say exited with code ${code}`));
      });
      currentSpeechProcess.on('error', (err) => {
        currentSpeechProcess = null;
        reject(err);
      });
    });
  }

  if (process.platform === 'win32') {
    const psCommand = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice('Microsoft Zira Desktop'); $s.Speak('${cleanText.replace(/'/g, "''")}')`;
    await execFileAsync('powershell', ['-Command', psCommand]);
    return;
  }

  throw new Error('TTS not supported on this platform.');
};