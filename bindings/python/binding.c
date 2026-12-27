#include <Python.h>

#include "../../src/tree_sitter/parser.h"

const TSLanguage *tree_sitter_css(void);
const TSLanguage *tree_sitter_inline_css(void);

static PyObject *language_css(PyObject *self, PyObject *args) {
  (void)self;
  (void)args;
  return PyCapsule_New((void *)tree_sitter_css(), "tree_sitter.Language", NULL);
}

static PyObject *language_inline_css(PyObject *self, PyObject *args) {
  (void)self;
  (void)args;
  return PyCapsule_New(
    (void *)tree_sitter_inline_css(),
    "tree_sitter.Language",
    NULL
  );
}

static PyMethodDef methods[] = {
  {"language_css",
    language_css,
    METH_NOARGS,
    "Return the css language capsule."},
  {"language_inline_css",
    language_inline_css,
    METH_NOARGS,
    "Return the inline_css language capsule."},
  {NULL, NULL, 0, NULL},
};

static struct PyModuleDef module = {
  PyModuleDef_HEAD_INIT,
  .m_name = "binding",
  .m_size = -1,
  .m_methods = methods,
};

PyMODINIT_FUNC PyInit_binding(void) {
  return PyModule_Create(&module);
}
