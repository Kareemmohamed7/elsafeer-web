'use strict';
// ============================================================================
// مدخل الـAPI للمسارات المتعددة / API entry for nested paths
// ----------------------------------------------------------------------------
// Vercel بيربط كل مجلد في api/ بمساره، فلازم ملف catch-all جوه كل مجلد عشان
// المسارات زي /api/products/... توصل لنفس الهاندلر الرئيسي.
// Vercel maps each folder under api/ to its own path, so every folder that has
// nested routes needs its own catch-all file that forwards to the main handler.
// ============================================================================
module.exports = require('../[...path].js');
