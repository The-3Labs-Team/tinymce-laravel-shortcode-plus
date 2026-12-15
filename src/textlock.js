/* global tinymce */

tinymce.PluginManager.add('textlock', function (editor, url) {
  const OPEN_TAG = '[textlock]'
  const CLOSE_TAG = '[/textlock]'

  /* Escape the typed text so it is inserted as plain text */
  const escapeText = function (text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
  }

  /* Wrap the selected content with the shortcode tags, keeping its formatting */
  const wrapSelection = function () {
    const range = editor.selection.getRng()
    const doc = editor.getDoc()
    const start = range.cloneRange()
    const end = range.cloneRange()
    const closeNode = doc.createTextNode(CLOSE_TAG)

    start.collapse(true)
    end.collapse(false)

    editor.undoManager.transact(function () {
      end.insertNode(closeNode)
      start.insertNode(doc.createTextNode(OPEN_TAG))
    })

    editor.selection.setCursorLocation(closeNode, CLOSE_TAG.length)
    editor.nodeChanged()
  }

  /* Ask for the text to lock and insert it at the cursor */
  const openDialog = function () {
    return editor.windowManager.open({
      title: 'Testo bloccato per l\'AI',
      body: {
        type: 'panel',
        items: [
          {
            type: 'textarea',
            name: 'text',
            label: 'Testo che l\'AI non deve modificare'
          }
        ]
      },
      buttons: [
        {
          type: 'cancel',
          text: 'Annulla'
        },
        {
          type: 'submit',
          text: 'Inserisci',
          primary: true
        }
      ],
      onSubmit: function (api) {
        const text = String(api.getData().text || '').trim()

        if (text) {
          editor.insertContent(OPEN_TAG + escapeText(text) + CLOSE_TAG)
        }

        api.close()
      }
    })
  }

  /* Wrap the selection, or open the dialog when nothing is selected */
  const lockText = function () {
    if (editor.selection.isCollapsed()) {
      openDialog()
      return
    }

    wrapSelection()
  }

  /* Add a lock icon */
  editor.ui.registry.addIcon('textlock', '<svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 0 448 512"><path d="M144 144v48H304V144c0-44.2-35.8-80-80-80s-80 35.8-80 80zM80 192V144C80 64.5 144.5 0 224 0s144 64.5 144 144v48h16c35.3 0 64 28.7 64 64V448c0 35.3-28.7 64-64 64H64c-35.3 0-64-28.7-64-64V256c0-35.3 28.7-64 64-64H80z"/></svg>')

  editor.ui.registry.addButton('textlock', {
    icon: 'textlock',
    tooltip: 'Blocca il testo per l\'AI',
    onAction: lockText
  })

  editor.ui.registry.addMenuItem('textlock', {
    text: 'Testo bloccato per l\'AI',
    onAction: lockText
  })

  /* Return the metadata for the help plugin */
  return {
    getMetadata: function () {
      return {
        name: 'Textlock Shortcode',
        url: 'https://github.com/The-3Labs-Team/tinymce-laravel-shortcode-plus'
      }
    }
  }
})
