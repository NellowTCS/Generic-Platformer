export class AudioManager {
    constructor() {
        this.sounds = {
            jump: new Audio('/Sounds/Soundeffects/jump.mp3'),
            coin: new Audio('/Sounds/Soundeffects/coin.mp3'),
            death: new Audio('/Sounds/Soundeffects/death.mp3'),
            win: new Audio('/Sounds/Soundeffects/win.mp3')
        };
        Object.values(this.sounds).forEach(sound => {
            sound.volume = 0.5;
            sound.preload = 'auto';
        });
    }

    play(soundName) {
        const sound = this.sounds[soundName];
        if (sound) {
            sound.currentTime = 0;
            sound.play().catch(e => console.log('Audio play failed:', e));
        }
    }
}