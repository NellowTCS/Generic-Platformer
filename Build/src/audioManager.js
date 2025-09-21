import { Howl } from 'howler';

export class AudioManager {
    constructor() {
        this.sounds = {
            jump: new Howl({
                src: ['/Sounds/Soundeffects/jump.mp3'],
                volume: 0.5,
                preload: true
            }),
            coin: new Howl({
                src: ['/Sounds/Soundeffects/coin.mp3'],
                volume: 0.5,
                preload: true
            }),
            death: new Howl({
                src: ['/Sounds/Soundeffects/death.mp3'],
                volume: 0.5,
                preload: true
            }),
            win: new Howl({
                src: ['/Sounds/Soundeffects/win.mp3'],
                volume: 0.5,
                preload: true
            })
        };
    }

    play(soundName) {
        const sound = this.sounds[soundName];
        if (sound) {
            sound.stop(); // Stop any currently playing instance
            sound.play();
        }
    }

    setVolume(soundName, volume) {
        const sound = this.sounds[soundName];
        if (sound) {
            sound.volume(volume);
        }
    }

    setGlobalVolume(volume) {
        Object.values(this.sounds).forEach(sound => {
            sound.volume(volume);
        });
    }

    mute(soundName) {
        const sound = this.sounds[soundName];
        if (sound) {
            sound.mute(true);
        }
    }

    unmute(soundName) {
        const sound = this.sounds[soundName];
        if (sound) {
            sound.mute(false);
        }
    }

    muteAll() {
        Object.values(this.sounds).forEach(sound => {
            sound.mute(true);
        });
    }

    unmuteAll() {
        Object.values(this.sounds).forEach(sound => {
            sound.mute(false);
        });
    }
}