const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtempSync, writeFileSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { spawnSync } = require('node:child_process')

const config = readFileSync(join(__dirname, '../.yarnrc.yml'), 'utf8')
const manager = require('../package.json').packageManager

function isolatedConfig(overrides, verify) {
    const cwd = mkdtempSync(join(tmpdir(), 'studup-git-pack-proxy-'))
    try {
        writeFileSync(
            join(cwd, 'package.json'),
            JSON.stringify({ name: 'proxy-regression', private: true, packageManager: manager }),
        )
        writeFileSync(join(cwd, 'yarn.lock'), '')
        writeFileSync(join(cwd, '.yarnrc.yml'), config)
        const env = { ...process.env }
        for (const key of [
            'HTTP_PROXY',
            'HTTPS_PROXY',
            'http_proxy',
            'https_proxy',
            'YARN_HTTP_PROXY',
            'YARN_HTTPS_PROXY',
            'YARN_ENABLE_STRICT_SSL',
        ])
            delete env[key]
        Object.assign(env, overrides)
        verify((key) => {
            const result = spawnSync('yarn', ['config', 'get', key, '--json'], { cwd, env, encoding: 'utf8', timeout: 15000 })
            assert.equal(result.status, 0, `Cannot inspect isolated Yarn setting ${key}`)
            return JSON.parse(result.stdout)
        })
    } finally {
        rmSync(cwd, { recursive: true, force: true })
    }
}

test('a separately packed Git dependency inherits both standard proxy variables', () => {
    isolatedConfig({ HTTP_PROXY: 'http://127.0.0.1:19451', HTTPS_PROXY: 'http://127.0.0.1:19452' }, (get) => {
        assert.equal(get('httpProxy'), 'http://127.0.0.1:19451')
        assert.equal(get('httpsProxy'), 'http://127.0.0.1:19452')
        assert.equal(get('enableStrictSsl'), true)
    })
})

for (const variables of [{}, { HTTP_PROXY: '', HTTPS_PROXY: '' }]) {
    test(`packing without ${Object.keys(variables).length ? 'nonempty' : 'defined'} proxy variables leaves direct networking and TLS intact`, () => {
        isolatedConfig(variables, (get) => {
            assert.equal(get('httpProxy'), '')
            assert.equal(get('httpsProxy'), '')
            assert.equal(get('enableStrictSsl'), true)
        })
    })
}

test('explicit Yarn proxy overrides retain precedence during Git packing', () => {
    isolatedConfig(
        {
            HTTP_PROXY: 'http://127.0.0.1:19451',
            HTTPS_PROXY: 'http://127.0.0.1:19452',
            YARN_HTTP_PROXY: 'http://127.0.0.1:19453',
            YARN_HTTPS_PROXY: 'http://127.0.0.1:19454',
        },
        (get) => {
            assert.equal(get('httpProxy'), 'http://127.0.0.1:19453')
            assert.equal(get('httpsProxy'), 'http://127.0.0.1:19454')
            assert.equal(get('enableStrictSsl'), true)
        },
    )
})
