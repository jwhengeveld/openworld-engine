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
    GL_FALSE = 0, GL_TRUE = 1, GL_TRIANGLES = 4, GL_COLOR_BUFFER_BIT = 0x4000, GL_CULL_FACE = 0xB44, GL_DEPTH_TEST = 0xB71, GL_BLEND = 0xBE2, GL_SCISSOR_TEST = 0xC11,
    GL_FLOAT = 0x1406, GL_UNSIGNED_BYTE = 0x1401, GL_UNSIGNED_SHORT_5_6_5 = 0x8363, GL_RGB = 0x1907, GL_SRC_ALPHA = 0x302, GL_ONE_MINUS_SRC_ALPHA = 0x303,
    GL_ARRAY_BUFFER = 0x8892, GL_STREAM_DRAW = 0x88E0, GL_STATIC_DRAW = 0x88E4, GL_FRAGMENT_SHADER = 0x8B30, GL_VERTEX_SHADER = 0x8B31, GL_LINK_STATUS = 0x8B82,
    GL_TEXTURE_2D = 0xDE1, GL_LINEAR = 0x2601, GL_CLAMP_TO_EDGE = 0x812F,
    GL_TEXTURE_MAG_FILTER = 0x2800, GL_TEXTURE_MIN_FILTER = 0x2801, GL_TEXTURE_WRAP_S = 0x2802, GL_TEXTURE_WRAP_T = 0x2803,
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
void glUniform4f(GLint l, GLfloat a, GLfloat b, GLfloat c, GLfloat d);
void glGenTextures(GLsizei n, GLuint* t);
void glBindTexture(GLenum d, GLuint t);
void glTexImage2D(GLenum d, GLint l, GLint f, GLsizei b, GLsizei h, GLint r, GLenum g, GLenum t, const void* p);
void glTexParameteri(GLenum d, GLenum w, GLint v);
void glGenBuffers(GLsizei n, GLuint* b);
void glBindBuffer(GLenum d, GLuint b);
void glBufferData(GLenum d, GLsizeiptr n, const void* p, GLenum g);
void glBufferSubData(GLenum d, GLintptr o, GLsizeiptr n, const void* p);
void glEnableVertexAttribArray(GLuint i);
void glDisableVertexAttribArray(GLuint i);
void glVertexAttribPointer(GLuint i, GLint n, GLenum t, GLboolean g, GLsizei stap, const void* o);
void glDrawArrays(GLenum m, GLint b, GLsizei n);
void glEnable(GLenum w);
void glDisable(GLenum w);
void glBlendFunc(GLenum a, GLenum b);
void glViewport(GLint x, GLint y, GLsizei b, GLsizei h);
void glClearColor(GLfloat r, GLfloat g, GLfloat b, GLfloat a);
void glClear(GLbitfield w);
