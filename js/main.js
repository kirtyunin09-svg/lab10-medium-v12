'use strict';

/* ============================================================
    Лабораторная работа № 10. Промисы и async/await.
    Вариант 12 (средний): измерение времени отклика
    нескольких серверов. Promise.all, Promise.race,
    Promise.allSettled, retry, индикатор загрузки.
   ============================================================ */

/**
 * Имитация запроса времени отклика сервера.
 * @param {string} host - адрес сервера
 * @param {number} delay - задержка ответа в мс
 * @returns {Promise<{host: string, responseTime: number}>}
 */
function fetchServerResponseTime(host, delay = 700) {
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            if (!host || typeof host !== 'string') {
                reject(new Error(`Некорректный адрес сервера: ${host}`));
                return;
            }
            if (host.startsWith('bad-')) {
                reject(new Error(`Сервер ${host} недоступен`));
                return;
            }
            const responseTime = Number((10 + Math.random() * 150).toFixed(1));
            resolve({ host, responseTime });
        }, delay);
    });
}

/**
 * Повторный запрос с ограничением попыток.
 * @param {Function} requestFn - функция, возвращающая промис
 * @param {number} attempts - максимальное число попыток
 * @returns {Promise<any>}
 */
async function withRetry(requestFn, attempts = 3) {
    let lastError;
    for (let i = 1; i <= attempts; i += 1) {
        try {
            return await requestFn();
        } catch (error) {
            lastError = error;
            console.warn(`Попытка ${i} из ${attempts} не удалась: ${error.message}`);
        }
    }
    throw lastError;
}

/**
 * Оборачивает промис таймаутом через Promise.race.
 * @param {Promise} promise - исходный промис
 * @param {number} ms - таймаут в мс
 * @returns {Promise}
 */
function withTimeout(promise, ms) {
    const timeout = new Promise((_, reject) => {
        setTimeout(() => reject(new Error(`Таймаут ${ms} мс`)), ms);
    });
    return Promise.race([promise, timeout]);
}

function log(outputId, message, isError = false) {
    const el = document.getElementById(outputId);
    el.textContent += message + '\n';
    el.classList.toggle('output--error', isError);
}

function clearOutput(outputId) {
    const el = document.getElementById(outputId);
    el.textContent = '';
    el.classList.remove('output--error');
}

function setLoading(btnId, loading) {
    const btn = document.getElementById(btnId);
    btn.disabled = loading;
    btn.textContent = loading ? 'Загрузка...' : btn.dataset.label;
}

/* ---------- 1. Promise.all: параллельное измерение ---------- */
document.getElementById('btn-all').addEventListener('click', async () => {
    const btn = document.getElementById('btn-all');
    btn.dataset.label = btn.textContent;
    setLoading('btn-all', true);
    clearOutput('output-all');
    const start = performance.now();

    try {
        log('output-all', 'Параллельное измерение 4 серверов...');
        const results = await Promise.all([
            fetchServerResponseTime('srv-01', 700),
            fetchServerResponseTime('srv-02', 700),
            fetchServerResponseTime('srv-03', 700),
            fetchServerResponseTime('srv-04', 700)
        ]);
        const elapsed = Math.round(performance.now() - start);

        results.forEach((r) => {
            log('output-all', `${r.host}: ${r.responseTime} мс`);
        });
        log('output-all', `Всего времени: ${elapsed} мс (параллельно)`);
    } catch (error) {
        log('output-all', `Ошибка в Promise.all: ${error.message}`, true);
    } finally {
        setLoading('btn-all', false);
    }
});

/* ---------- 2. Promise.race: таймаут ---------- */
document.getElementById('btn-race').addEventListener('click', async () => {
    const btn = document.getElementById('btn-race');
    btn.dataset.label = btn.textContent;
    setLoading('btn-race', true);
    clearOutput('output-race');

    try {
        log('output-race', 'Запрос с таймаутом 500 мс (сервер отвечает через 1000 мс)...');
        const data = await withTimeout(fetchServerResponseTime('srv-slow', 1000), 500);
        log('output-race', `Успех: ${data.host} — ${data.responseTime} мс`);
    } catch (error) {
        log('output-race', `Ошибка: ${error.message}`, true);
    } finally {
        log('output-race', 'Завершено');
        setLoading('btn-race', false);
    }
});

/* ---------- 3. Promise.allSettled: частичные ошибки ---------- */
document.getElementById('btn-settled').addEventListener('click', async () => {
    const btn = document.getElementById('btn-settled');
    btn.dataset.label = btn.textContent;
    setLoading('btn-settled', true);
    clearOutput('output-settled');

    try {
        log('output-settled', 'Измерение: srv-01, bad-02 (ошибка), srv-03...');
        const results = await Promise.allSettled([
            fetchServerResponseTime('srv-01', 600),
            fetchServerResponseTime('bad-02', 600),
            fetchServerResponseTime('srv-03', 600)
        ]);

        results.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                const r = result.value;
                log('output-settled', `[${index}] OK: ${r.host} — ${r.responseTime} мс`);
            } else {
                log('output-settled', `[${index}] FAIL: ${result.reason.message}`, true);
            }
        });
        log('output-settled', 'Все операции завершены независимо от исхода');
    } finally {
        setLoading('btn-settled', false);
    }
});

/* ---------- 4. Retry с ограничением попыток ---------- */
document.getElementById('btn-retry').addEventListener('click', async () => {
    const btn = document.getElementById('btn-retry');
    btn.dataset.label = btn.textContent;
    setLoading('btn-retry', true);
    clearOutput('output-retry');

    try {
        log('output-retry', 'Запрос с retry (до 3 попыток)...');
        // Первые 2 попытки имитируют сбой, 3-я успешна
        let attempt = 0;
        const data = await withRetry(async () => {
            attempt += 1;
            if (attempt < 3) {
                throw new Error(`Временный сбой (попытка ${attempt})`);
            }
            return fetchServerResponseTime('srv-retry', 400);
        }, 3);
        log('output-retry', `Успех с попытки ${attempt}: ${data.host} — ${data.responseTime} мс`);
    } catch (error) {
        log('output-retry', `Все попытки исчерпаны: ${error.message}`, true);
    } finally {
        log('output-retry', 'Завершено');
        setLoading('btn-retry', false);
    }
});
