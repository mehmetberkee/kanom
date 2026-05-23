%% analyze_calibration.m
% Calibration and signal processing analysis for the smart cane distance sensor.
% Input: calibration/calibration_measurements.csv
% Outputs: tables and figures under matlab/output/

clear; clc; close all;

scriptDir = fileparts(mfilename('fullpath'));
repoRoot = fileparts(scriptDir);
dataFile = fullfile(repoRoot, 'calibration', 'calibration_measurements.csv');
outputDir = fullfile(scriptDir, 'output');
if ~exist(outputDir, 'dir')
    mkdir(outputDir);
end

if ~isfile(dataFile)
    error("Calibration file not found: %s", dataFile);
end

data = readtable(dataFile);
validateCalibrationTable(data);

referenceCm = data.reference_cm;
measuredCm = data.measured_cm;

% Linear model maps raw measured sensor distance to reference distance.
coefficients = polyfit(measuredCm, referenceCm, 1);
slope = coefficients(1);
intercept = coefficients(2);
calibratedCm = polyval(coefficients, measuredCm);

rawError = measuredCm - referenceCm;
calibratedError = calibratedCm - referenceCm;

errorTable = table( ...
    data.sample_id, referenceCm, measuredCm, calibratedCm, rawError, calibratedError, ...
    abs(rawError), abs(calibratedError), ...
    'VariableNames', {'sample_id','reference_cm','measured_cm','calibrated_cm', ...
    'raw_error_cm','calibrated_error_cm','raw_abs_error_cm','calibrated_abs_error_cm'});

summary = table( ...
    slope, intercept, ...
    mean(abs(rawError)), sqrt(mean(rawError.^2)), max(abs(rawError)), ...
    mean(abs(calibratedError)), sqrt(mean(calibratedError.^2)), max(abs(calibratedError)), ...
    'VariableNames', {'slope','intercept','raw_mae_cm','raw_rmse_cm','raw_max_abs_error_cm', ...
    'calibrated_mae_cm','calibrated_rmse_cm','calibrated_max_abs_error_cm'});

writetable(errorTable, fullfile(outputDir, 'calibration_error_table.csv'));
writetable(summary, fullfile(outputDir, 'calibration_summary.csv'));

fprintf("Linear calibration model:\n");
fprintf("reference_cm = %.6f * measured_cm + %.6f\n\n", slope, intercept);
disp(summary);

sampleIndex = (1:height(data))';
movingAverageWindow = 3;
movingAverageCm = movmean(measuredCm, movingAverageWindow);
lowPassCm = firstOrderLowPass(measuredCm, 0.35);

filterTable = table( ...
    data.sample_id, measuredCm, movingAverageCm, lowPassCm, ...
    'VariableNames', {'sample_id','measured_cm','moving_average_cm','low_pass_cm'});
writetable(filterTable, fullfile(outputDir, 'filter_examples.csv'));

fig1 = figure('Name', 'Calibration Curve', 'Color', 'w');
scatter(measuredCm, referenceCm, 45, [0.0 0.35 0.8], 'filled');
hold on;
xFit = linspace(min(measuredCm), max(measuredCm), 100);
yFit = polyval(coefficients, xFit);
plot(xFit, yFit, 'Color', [0.85 0.2 0.1], 'LineWidth', 1.8);
grid on;
xlabel('Measured distance (cm)');
ylabel('Reference distance (cm)');
title('Linear Calibration Curve');
legend('Calibration samples', sprintf('y = %.3fx %+.3f', slope, intercept), 'Location', 'northwest');
saveas(fig1, fullfile(outputDir, 'calibration_curve.png'));

fig2 = figure('Name', 'Calibration Error', 'Color', 'w');
plot(referenceCm, rawError, 'o-', 'Color', [0.85 0.55 0.0], 'LineWidth', 1.3);
hold on;
plot(referenceCm, calibratedError, 's-', 'Color', [0.1 0.55 0.2], 'LineWidth', 1.3);
yline(0, '--k');
grid on;
xlabel('Reference distance (cm)');
ylabel('Error (cm)');
title('Raw vs Calibrated Error');
legend('Raw error', 'Calibrated error', 'Zero error', 'Location', 'best');
saveas(fig2, fullfile(outputDir, 'calibration_error.png'));

fig3 = figure('Name', 'Signal Filtering Examples', 'Color', 'w');
plot(sampleIndex, measuredCm, 'o-', 'Color', [0.5 0.5 0.5], 'LineWidth', 1.0);
hold on;
plot(sampleIndex, movingAverageCm, 's-', 'Color', [0.0 0.35 0.8], 'LineWidth', 1.4);
plot(sampleIndex, lowPassCm, '^-', 'Color', [0.85 0.2 0.1], 'LineWidth', 1.4);
grid on;
xlabel('Sample');
ylabel('Distance (cm)');
title('Moving Average and Low-Pass Filter Examples');
legend('Measured', sprintf('Moving average, N=%d', movingAverageWindow), ...
    'First-order low-pass, alpha=0.35', 'Location', 'best');
saveas(fig3, fullfile(outputDir, 'filter_examples.png'));

fprintf("Outputs written to: %s\n", outputDir);

function validateCalibrationTable(data)
    requiredColumns = {'sample_id', 'reference_cm', 'measured_cm'};
    for k = 1:numel(requiredColumns)
        if ~ismember(requiredColumns{k}, data.Properties.VariableNames)
            error("Calibration CSV must contain column '%s'.", requiredColumns{k});
        end
    end

    if any(~isfinite(data.reference_cm)) || any(~isfinite(data.measured_cm))
        error("Calibration values must be finite numeric values.");
    end
end

function filtered = firstOrderLowPass(values, alpha)
    filtered = zeros(size(values));
    filtered(1) = values(1);
    for k = 2:numel(values)
        filtered(k) = alpha * values(k) + (1 - alpha) * filtered(k - 1);
    end
end
