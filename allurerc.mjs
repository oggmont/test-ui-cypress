// Allure 3 report settings (make report): the results Cypress wrote, one HTML report.
export default {
  name: 'Runlist UI tests (Cypress)',
  output: './reports/allure-report',
  plugins: {
    awesome: {
      options: { reportName: 'Runlist UI tests (Cypress)', singleFile: false, groupBy: ['parentSuite', 'suite'] },
    },
  },
};
