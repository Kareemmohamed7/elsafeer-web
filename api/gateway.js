'use strict';
// ============================================================================
// مدخل الـAPI الموحد / single API entry
// ----------------------------------------------------------------------------
// Vercel بيمشي على ملف واحد لكل مستوى، فكل مسارات /api/* بتتحول هنا من
// vercel.json (rewrite) والهاندلر بيقرأ المسار الحقيقي من ?__p=.
// Vercel routes one file per path level, so vercel.json rewrites every /api/*
// request here and the handler reads the real path from the ?__p= parameter.
// ============================================================================
module.exports = require('./[...path].js');
