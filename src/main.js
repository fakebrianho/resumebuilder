import './style.css';
import './resume.css';
import { app, load } from './state.js';
import { initEditor, renderEditor, refreshCheckList } from './editor.js';
import { initPreview, renderPreview } from './preview.js';
import { initActions, updateChrome } from './actions.js';

app.state = load();
app.hooks.editor = renderEditor;
app.hooks.preview = renderPreview;
app.hooks.afterPreview = updateChrome;
app.hooks.checks = refreshCheckList;

initEditor();
initPreview();
initActions();
renderEditor();
renderPreview();

// web fonts/system fonts can shift metrics after first paint; re-measure once they settle
document.fonts?.ready.then(renderPreview);
