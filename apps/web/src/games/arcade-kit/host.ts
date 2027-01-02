/** What the page lends a browser-only game: the sound choice shared by the whole site. */
export type HostSound = { soundsOn(): boolean; setSounds(on: boolean): void };

/** Starts a game inside an empty element. The function it returns frees everything it made. */
export type StartGame = (host: HTMLElement, sound: HostSound) => () => void;
