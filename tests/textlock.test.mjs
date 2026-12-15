import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pluginPath = path.join(__dirname, '..', 'src', 'textlock.js')
const pluginSource = fs.readFileSync(pluginPath, 'utf8')

/** Fake range that records where each node is inserted. */
function createRange (insertedNodes, edge = null) {
  return {
    cloneRange () {
      return createRange(insertedNodes)
    },
    collapse (toStart) {
      edge = toStart ? 'start' : 'end'
    },
    insertNode (node) {
      insertedNodes.push({ edge, text: node.text })
    }
  }
}

function createHarness ({ collapsed }) {
  const registeredPlugins = {}
  const context = vm.createContext({
    tinymce: {
      PluginManager: {
        add (name, factory) {
          registeredPlugins[name] = factory
        }
      }
    }
  })

  vm.runInContext(pluginSource, context, { filename: pluginPath })

  const openedDialogs = []
  const buttons = {}
  const insertedNodes = []
  const editor = {
    selection: {
      isCollapsed: () => collapsed,
      getRng: () => createRange(insertedNodes),
      setCursorLocation () {}
    },
    getDoc: () => ({ createTextNode: (text) => ({ text }) }),
    undoManager: { transact: (callback) => callback() },
    nodeChanged () {},
    windowManager: {
      open (config) {
        openedDialogs.push(config)
        return config
      }
    },
    insertContentCalls: [],
    insertContent (value) {
      this.insertContentCalls.push(value)
    },
    ui: {
      registry: {
        addIcon () {},
        addButton (name, config) {
          buttons[name] = config
        },
        addMenuItem () {}
      }
    }
  }

  registeredPlugins.textlock(editor, '')

  return { buttons, editor, insertedNodes, openedDialogs }
}

function submitDialog (text) {
  const harness = createHarness({ collapsed: true })
  harness.buttons.textlock.onAction()
  harness.openedDialogs.at(-1).onSubmit({ getData: () => ({ text }), close () {} })

  return harness.editor.insertContentCalls
}

function testSelectionIsWrappedWithTheTags () {
  const harness = createHarness({ collapsed: false })
  harness.buttons.textlock.onAction()

  assert.equal(harness.openedDialogs.length, 0)
  assert.deepEqual(harness.insertedNodes, [
    { edge: 'end', text: '[/textlock]' },
    { edge: 'start', text: '[textlock]' }
  ])
}

function testWithoutSelectionTheDialogOpens () {
  const harness = createHarness({ collapsed: true })
  harness.buttons.textlock.onAction()

  assert.equal(harness.openedDialogs.length, 1)
  assert.equal(harness.insertedNodes.length, 0)
}

function testDialogTextIsInsertedInTheShortcode () {
  assert.deepEqual(submitDialog('  Una frase da non toccare  '), ['[textlock]Una frase da non toccare[/textlock]'])
}

function testDialogTextIsInsertedAsPlainText () {
  assert.deepEqual(submitDialog('a < b & <strong>c</strong>'), ['[textlock]a &lt; b &amp; &lt;strong&gt;c&lt;/strong&gt;[/textlock]'])
}

function testEmptyDialogInsertsNothing () {
  assert.deepEqual(submitDialog('   '), [])
}

const tests = [
  ['selection is wrapped with the tags', testSelectionIsWrappedWithTheTags],
  ['without selection the dialog opens', testWithoutSelectionTheDialogOpens],
  ['dialog text is inserted in the shortcode', testDialogTextIsInsertedInTheShortcode],
  ['dialog text is inserted as plain text', testDialogTextIsInsertedAsPlainText],
  ['empty dialog inserts nothing', testEmptyDialogInsertsNothing]
]

let failures = 0

for (const [name, testFn] of tests) {
  try {
    testFn()
    console.log(`PASS ${name}`)
  } catch (error) {
    failures += 1
    console.error(`FAIL ${name}`)
    console.error(error)
  }
}

if (failures > 0) {
  process.exitCode = 1
}
