%% collect_smart_cane_data.m
% Continuous smart cane data collection for the final project.
% Primary source: Raspberry Pi HTTP API, for example http://192.168.22.129:5050/status
% Fallback source: calibration/calibration_measurements.csv when the API is offline.

clear; clc;

scriptDir = fileparts(mfilename('fullpath'));
repoRoot = fileparts(scriptDir);
outputDir = fullfile(scriptDir, 'output');
if ~exist(outputDir, 'dir')
    mkdir(outputDir);
end

apiUrl = "http://192.168.22.129:5050/status";
samplePeriodSec = 0.5;
maxSamples = inf;              % Change to a number, for example 300, for a fixed run.
fallbackCsv = fullfile(repoRoot, 'calibration', 'calibration_measurements.csv');
logCsv = fullfile(outputDir, 'live_capture.csv');

fprintf("Smart cane MATLAB data collection started.\n");
fprintf("API URL: %s\n", apiUrl);
fprintf("Fallback CSV: %s\n", fallbackCsv);
fprintf("Press Ctrl+C to stop.\n\n");

opts = weboptions('Timeout', 2);
apiAvailable = false;
fallbackData = table();
fallbackIndex = 1;

try
    testPayload = webread(apiUrl + "?t=" + string(posixtime(datetime('now'))), opts);
    apiAvailable = isfield(testPayload, 'distance');
    if apiAvailable
        fprintf("Connected to Raspberry Pi API.\n");
    end
catch apiError
    fprintf("API not reachable: %s\n", apiError.message);
end

if ~apiAvailable
    if ~isfile(fallbackCsv)
        error("Fallback CSV not found: %s", fallbackCsv);
    end
    fallbackData = readtable(fallbackCsv);
    validateFallbackColumns(fallbackData);
    fprintf("Using CSV fallback with %d calibration rows.\n", height(fallbackData));
end

fig = figure('Name', 'Smart Cane Live Data', 'Color', 'w');
tiledlayout(fig, 2, 1);

axDistance = nexttile;
distanceLine = animatedline(axDistance, 'Color', [0.0 0.35 0.8], 'LineWidth', 1.5);
yline(axDistance, 80, '--', 'Warning', 'Color', [0.85 0.55 0.0]);
yline(axDistance, 40, '--', 'Danger', 'Color', [0.85 0.2 0.1]);
yline(axDistance, 20, '--', 'Critical', 'Color', [0.7 0.0 0.0]);
grid(axDistance, 'on');
xlabel(axDistance, 'Time (s)');
ylabel(axDistance, 'Distance (cm)');
title(axDistance, 'Measured Distance');

axRisk = nexttile;
riskLine = animatedline(axRisk, 'Color', [0.1 0.55 0.2], 'LineWidth', 1.5, 'Marker', '.');
ylim(axRisk, [0.5 4.5]);
yticks(axRisk, 1:4);
yticklabels(axRisk, {'Safe', 'Warning', 'Danger', 'Critical'});
grid(axRisk, 'on');
xlabel(axRisk, 'Time (s)');
ylabel(axRisk, 'Risk Level');
title(axRisk, 'Risk State');

startTime = datetime('now');
rows = table();
sampleNumber = 0;

while ishandle(fig) && sampleNumber < maxSamples
    sampleNumber = sampleNumber + 1;
    elapsedSec = seconds(datetime('now') - startTime);

    if apiAvailable
        try
            sample = readApiSample(apiUrl, opts);
        catch apiError
            warning('API read failed, switching to CSV fallback: %s', apiError.message);
            apiAvailable = false;
            if isempty(fallbackData)
                fallbackData = readtable(fallbackCsv);
                validateFallbackColumns(fallbackData);
            end
            [sample, fallbackIndex] = readFallbackSample(fallbackData, fallbackIndex);
        end
    else
        [sample, fallbackIndex] = readFallbackSample(fallbackData, fallbackIndex);
    end

    addpoints(distanceLine, elapsedSec, sample.distance_cm);
    addpoints(riskLine, elapsedSec, riskToNumber(sample.risk));
    title(axDistance, sprintf('Measured Distance: %.1f cm | Cane: %s | Buzzer: %s', ...
        sample.distance_cm, char(sample.cane), char(sample.buzzer)));
    drawnow limitrate;

    newRow = table( ...
        sampleNumber, datetime('now'), elapsedSec, sample.distance_cm, ...
        string(sample.risk), string(sample.buzzer), string(sample.cane), string(sample.source), ...
        'VariableNames', {'sample','timestamp','elapsed_sec','distance_cm','risk','buzzer','cane','source'});
    if isempty(rows)
        rows = newRow;
    else
        rows = [rows; newRow]; %#ok<AGROW>
    end

    if mod(sampleNumber, 10) == 0
        writetable(rows, logCsv);
        fprintf("Samples: %d | latest distance: %.1f cm | source: %s\n", ...
            sampleNumber, sample.distance_cm, char(sample.source));
    end

    pause(samplePeriodSec);
end

if ~isempty(rows)
    writetable(rows, logCsv);
    fprintf("\nSaved live capture log: %s\n", logCsv);
end

function sample = readApiSample(apiUrl, opts)
    payload = webread(apiUrl + "?t=" + string(posixtime(datetime('now'))), opts);

    distance = getFieldOrDefault(payload, 'distance', NaN);
    if isempty(distance) || ~isnumeric(distance)
        distance = NaN;
    end

    sample = struct();
    sample.distance_cm = double(distance);
    sample.risk = string(getFieldOrDefault(payload, 'risk', deriveRisk(distance)));
    sample.buzzer = string(getFieldOrDefault(payload, 'buzzer', deriveBuzzer(sample.risk)));
    sample.cane = string(getFieldOrDefault(payload, 'cane', 'Unknown'));
    sample.source = "http-api";
end

function [sample, nextIndex] = readFallbackSample(data, index)
    if index > height(data)
        index = 1;
    end

    measured = data.measured_cm(index);
    risk = deriveRisk(measured);

    sample = struct();
    sample.distance_cm = measured;
    sample.risk = risk;
    sample.buzzer = deriveBuzzer(risk);
    sample.cane = "CSV fallback";
    sample.source = "csv-fallback";
    nextIndex = index + 1;
end

function value = getFieldOrDefault(payload, fieldName, defaultValue)
    if isfield(payload, fieldName)
        value = payload.(fieldName);
    else
        value = defaultValue;
    end
end

function validateFallbackColumns(data)
    requiredColumns = {'reference_cm', 'measured_cm'};
    for k = 1:numel(requiredColumns)
        if ~ismember(requiredColumns{k}, data.Properties.VariableNames)
            error("Fallback CSV must contain column '%s'.", requiredColumns{k});
        end
    end
end

function risk = deriveRisk(distanceCm)
    if isnan(distanceCm)
        risk = "Unknown";
    elseif distanceCm <= 20
        risk = "Critical";
    elseif distanceCm <= 40
        risk = "Danger";
    elseif distanceCm <= 80
        risk = "Warning";
    else
        risk = "Safe";
    end
end

function buzzer = deriveBuzzer(risk)
    switch string(risk)
        case "Critical"
            buzzer = "Fast";
        case "Danger"
            buzzer = "Fast";
        case "Warning"
            buzzer = "Slow";
        otherwise
            buzzer = "Off";
    end
end

function riskNumber = riskToNumber(risk)
    switch string(risk)
        case "Safe"
            riskNumber = 1;
        case "Warning"
            riskNumber = 2;
        case "Danger"
            riskNumber = 3;
        case "Critical"
            riskNumber = 4;
        otherwise
            riskNumber = NaN;
    end
end
