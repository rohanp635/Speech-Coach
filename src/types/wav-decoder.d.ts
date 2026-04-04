declare module "wav-decoder" {
  export type AudioData = {
    sampleRate: number;
    channelData: Float32Array[];
  };

  export function decode(
    source: ArrayBuffer | Buffer,
    options?: { symmetric?: boolean },
  ): Promise<AudioData>;

  export function sync(
    source: ArrayBuffer | Buffer,
    options?: { symmetric?: boolean },
  ): AudioData;
}
