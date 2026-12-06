import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HealthTracking } from './health-tracking';

describe('HealthTracking', () => {
  let component: HealthTracking;
  let fixture: ComponentFixture<HealthTracking>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HealthTracking],
    }).compileComponents();

    fixture = TestBed.createComponent(HealthTracking);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
