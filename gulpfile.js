const gulp = require('gulp');

gulp.task('generate-endpoint-catalog', (done) => {
  const generateEndpointCatalog = require('./gulp/tasks/generate-endpoint-catalog');
  generateEndpointCatalog();
  done();
});

gulp.task('generate-markdown', () => {
  const generateMarkdown = require('./gulp/tasks/generate-markdown');
  return generateMarkdown();
});
