export class LevelManager {
    constructor(db) {
        this.db = db;
    }

    async loadDefaultLevel(builtInLevels, level) {
        builtInLevels[0].matrix = builtInLevels[0].matrix.map((row, r) =>
            r === 0 || r === 18 ? row.map(() => 1) :
                r === 5 ? row.map((_, c) => c >= 9 && c <= 11 ? 2 : 0) :
                    r === 14 ? row.map((_, c) => c >= 9 && c <= 15 ? 3 : 0) :
                        row.map((_, c) =>
                            c === 0 || c === 24 ? 1 :
                                c === 2 && r === 17 ? 6 :
                                    c === 8 && r === 17 ? 4 :
                                        c === 5 && r === 2 ? 5 : 0
                        )
        );

        level.matrix = JSON.parse(JSON.stringify(builtInLevels[0].matrix));
        level.name = builtInLevels[0].name;
    }

    validateLevel(matrix) {
        let hasStart = false;
        let hasFinish = false;
        for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
                if (matrix[r][c] === 6) hasStart = true;
                if (matrix[r][c] === 4) hasFinish = true;
            }
        }
        return hasStart && hasFinish;
    }

    async saveLevel(name, matrix) {
        const tx = this.db.transaction("levels", "readwrite");
        const store = tx.objectStore("levels");
        await new Promise((resolve, reject) => {
            const req = store.put({ name, matrix });
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    }

    async loadLevel(name, level) {
        const tx = this.db.transaction("levels", "readonly");
        const store = tx.objectStore("levels");
        const data = await new Promise((resolve, reject) => {
            const req = store.get(name);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        if (data) {
            level.matrix = JSON.parse(JSON.stringify(data.matrix));
        }
    }

    async deleteLevel(name) {
        const tx = this.db.transaction("levels", "readwrite");
        const store = tx.objectStore("levels");
        await new Promise((resolve, reject) => {
            const req = store.delete(name);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    }
}