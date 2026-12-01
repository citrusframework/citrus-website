const gulp = require('gulp');

gulp.task('generate-markdown', () => {
  const generateMarkdown = require('./gulp/tasks/generate-markdown');
  return generateMarkdown();
});
