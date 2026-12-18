module.exports = {
  collectCoverageFrom: ['src/workspace/**/*.{js,jsx}'],
  coveragePathIgnorePatterns: ['/node_modules/', '/dist/'],
  testMatch: ['**/__tests__/**/*.test.cjs'],
  testEnvironment: 'node',
};
