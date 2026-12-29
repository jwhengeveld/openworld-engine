// Het kleine stukje OpenGL ES 2.0 dat tekenen.c gebruikt, voor de proeven op een computer (zie nepgl.c).
#pragma once
#include <stddef.h>
typedef unsigned int GLenum, GLuint, GLbitfield;
typedef int GLint, GLsizei;
typedef unsigned char GLboolean, GLubyte;
typedef float GLfloat;
typedef char GLchar;
typedef ptrdiff_t GLsizeiptr, GLintptr;
enum {
    GL_FALSE = 0, GL_TRIANGLES = 4, GL_DEPTH_BUFFER_BIT = 0x100, GL_COLOR_BUFFER_BIT = 0x4000,
    GL_BACK = 0x405, GL_CULL_FACE = 0xB44, GL_DEPTH_TEST = 0xB71, GL_BLEND = 0xBE2, GL_SCISSOR_TEST = 0xC11,
    GL_FLOAT = 0x1406, GL_SRC_ALPHA = 0x302, GL_ONE_MINUS_SRC_ALPHA = 0x303, GL_ARRAY_BUFFER = 0x8892,
    GL_STREAM_DRAW = 0x88E0, GL_STATIC_DRAW = 0x88E4, GL_FRAGMENT_SHADER = 0x8B30, GL_VERTEX_SHADER = 0x8B31,
    GL_LINK_STATUS = 0x8B82,
};
GLuint glCreateShader(GLenum t);
void glShaderSource(GLuint s, GLsizei n, const GLchar* const* bron, const GLint* l);
void glCompileShader(GLuint s);
GLuint glCreateProgram(void);
void glAttachShader(GLuint p, GLuint s);
void glBindAttribLocation(GLuint p, GLuint i, const GLchar* n);
void glLinkProgram(GLuint p);
void glGetProgramiv(GLuint p, GLenum w, GLint* uit);
GLint glGetUniformLocation(GLuint p, const GLchar* n);
void glUseProgram(GLuint p);
void glUniform2f(GLint l, GLfloat a, GLfloat b);
void glUniform3f(GLint l, GLfloat a, GLfloat b, GLfloat c);
void glUniformMatrix4fv(GLint l, GLsizei n, GLboolean t, const GLfloat* m);
void glGenBuffers(GLsizei n, GLuint* b);
void glDeleteBuffers(GLsizei n, const GLuint* b);
void glBindBuffer(GLenum d, GLuint b);
void glBufferData(GLenum d, GLsizeiptr n, const void* p, GLenum g);
void glBufferSubData(GLenum d, GLintptr o, GLsizeiptr n, const void* p);
void glEnableVertexAttribArray(GLuint i);
void glVertexAttribPointer(GLuint i, GLint n, GLenum t, GLboolean g, GLsizei stap, const void* o);
void glDrawArrays(GLenum m, GLint b, GLsizei n);
void glEnable(GLenum w);
void glDisable(GLenum w);
void glCullFace(GLenum w);
void glBlendFunc(GLenum a, GLenum b);
void glViewport(GLint x, GLint y, GLsizei b, GLsizei h);
void glScissor(GLint x, GLint y, GLsizei b, GLsizei h);
void glClearColor(GLfloat r, GLfloat g, GLfloat b, GLfloat a);
void glClear(GLbitfield w);
