import { type Page, type Locator, expect } from '@playwright/test';

export class JobsPage {
  readonly page: Page;
  readonly searchInput: Locator;
  readonly searchButton: Locator;
  readonly locationFilter: Locator;
  readonly typeFilter: Locator;
  readonly categoryFilter: Locator;
  readonly sortFilter: Locator;
  readonly jobList: Locator;
  readonly jobCards: Locator;
  readonly pagination: Locator;

  readonly jobModal: Locator;
  readonly modalContent: Locator;
  readonly closeModalButton: Locator;

  readonly postJobButton: Locator;
  readonly jobTitleInput: Locator;
  readonly companyInput: Locator;
  readonly jobLocationInput: Locator;
  readonly jobTypeSelect: Locator;
  readonly jobCategoryInput: Locator;
  readonly salaryMinInput: Locator;
  readonly salaryMaxInput: Locator;
  readonly descriptionInput: Locator;
  readonly requirementsInput: Locator;
  readonly jobStatusSelect: Locator;
  readonly submitJobButton: Locator;
  readonly previousPageButton: Locator;
  readonly nextPageButton: Locator;
  readonly pageButtons: Locator;

  constructor(page: Page) {
    this.page = page;
    this.searchInput = page.locator('#searchInput');
    this.searchButton = page.getByRole('button', {name: 'Search', exact: true});
    this.locationFilter = page.locator('#filterLocation');
    this.typeFilter = page.locator('#filterType');
    this.categoryFilter = page.locator('#filterCategory');
    this.sortFilter = page.locator('#filterSort');
    this.jobList = page.locator('#jobList');
    this.jobCards = page.locator('.job-card');
    this.pagination = page.locator('#pagination');
    this.jobModal = page.locator('#jobModal');
    this.modalContent = page.locator('#modalContent');
    this.closeModalButton = page.locator('.modal-close');
    this.postJobButton = page.getByRole('button', {name: '+ Post a Job'});
    this.jobTitleInput = page.locator('#jfTitle');
    this.companyInput = page.locator('#jfCompany');
    this.jobLocationInput = page.locator('#jfLocation');
    this.jobTypeSelect = page.locator('#jfType');
    this.jobCategoryInput = page.locator('#jfCategory');
    this.salaryMinInput = page.locator('#jfSalaryMin');
    this.salaryMaxInput = page.locator('#jfSalaryMax');
    this.descriptionInput = page.locator('#jfDescription');
    this.requirementsInput = page.locator('#jfRequirements');
    this.jobStatusSelect = page.locator('#jfStatus');
    this.submitJobButton = page.locator('#jobModal button[type="submit"]');
    this.previousPageButton = this.pagination.getByRole('button', {name: 'Prev'});
    this.nextPageButton = this.pagination.getByRole('button', {name: 'Next'});
    this.pageButtons = this.pagination.locator('button');
  }

  async searchJobs(keyword: string) {
    await this.searchInput.fill(keyword);
    await this.searchButton.click();
  }

  async searchJobsWithEnter(keyword: string) {
  await this.searchInput.fill(keyword);
  await this.searchInput.press('Enter');
}

  async clearLocationFilter() {
  await this.locationFilter.selectOption({ index: 0 });
}

async clearTypeFilter() {
  await this.typeFilter.selectOption({ index: 0 });
}

async clearCategoryFilter() {
  await this.categoryFilter.selectOption({ index: 0 });
}

  async filterByLocation(location: string) {
    await this.locationFilter.selectOption(location);
  }

  async filterByType(type: string) {
    await this.typeFilter.selectOption(type);
  }

  async filterByCategory(category: string) {
    await this.categoryFilter.selectOption(category);
  }

  async sortJobs(sort: string) {
    await this.sortFilter.selectOption(sort);
  }

  async openJob(title: string) {
    await this.jobCards.filter({ hasText: title }).first().click();
  }

  async closeJobModal() {
    await this.closeModalButton.click();
  }

  async expectJobVisible(title: string) {
    await expect(this.jobList).toContainText(title);
  }

  async expectNoJobsFound() {
    await expect(this.jobList).toContainText('No jobs found');
  }

  async openPostJobForm() {
    await this.postJobButton.click();
    await expect(this.jobModal).toHaveClass(/active/);
  }

  async fillJobForm(job: {
    title: string;
    company: string;
    location: string;
    jobType: string;
    category: string;
    salaryMin: string;
    salaryMax: string;
    description: string;
    requirements: string;
    status: string;
  }) {
    await this.jobTitleInput.fill(job.title);
    await this.companyInput.fill(job.company);
    await this.jobLocationInput.fill(job.location);
    await this.jobTypeSelect.selectOption(job.jobType);
    await this.jobCategoryInput.fill(job.category);
    await this.salaryMinInput.fill(job.salaryMin);
    await this.salaryMaxInput.fill(job.salaryMax);
    await this.descriptionInput.fill(job.description);
    await this.requirementsInput.fill(job.requirements);
    await this.jobStatusSelect.selectOption(job.status);
  }

  async submitJob() {
    await this.submitJobButton.click();
  }

  async expectJobFormVisible() {
    await expect(this.jobTitleInput).toBeVisible();
    await expect(this.companyInput).toBeVisible();
    await expect(this.submitJobButton).toBeVisible();
  }

async getSortOptions() {
  return this.sortFilter.locator('option').evaluateAll(options =>
    options.map(option => ({
      text: option.textContent?.trim(),
      value: (option as HTMLOptionElement).value,
    }))
  );
}

async getJobCardTexts() {
  return this.jobCards.allTextContents();
}
 
 async getJobCartCount() {
  return this.jobCards.count();
 }

 async goToNextPage() {
  await this.nextPageButton.click();
 }

 async goToPreviousPage() {
  await this.previousPageButton.click();
 }

 async closeJobModalWithEscape() {
  await this.page.keyboard.press('Escape');
}


}

 

 
