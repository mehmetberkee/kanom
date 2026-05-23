function create_smart_cane_model()
%CREATE_SMART_CANE_MODEL Build the SmartCaneControl Simulink model.
%
% Run this file from MATLAB:
%   cd simulink
%   create_smart_cane_model
%
% The generated model contains:
% - distance, tilt, and setpoint inputs
% - setpoint/error calculation
% - fuzzy controller branch with toolbox block when available
% - fallback fuzzy-like subsystem when the toolbox block is unavailable
% - optional PID branch
% - PWM buzzer output
% - scopes for distance/error/control/PWM monitoring

model = 'SmartCaneControl';
modelFile = [model '.slx'];

if bdIsLoaded(model)
    close_system(model, 0);
end

new_system(model);
open_system(model);
set_param(model, ...
    'StopTime', '20', ...
    'Solver', 'FixedStepDiscrete', ...
    'FixedStep', '0.05', ...
    'SaveFormat', 'StructureWithTime');

% Input layer
addBlock('simulink/Sources/In1', [model '/Distance_cm'], [40 70 90 90]);
addBlock('simulink/Sources/In1', [model '/Tilt_deg'], [40 180 90 200]);
addBlock('simulink/Sources/In1', [model '/Setpoint_cm'], [40 290 90 310]);
set_param([model '/Distance_cm'], 'Port', '1');
set_param([model '/Tilt_deg'], 'Port', '2');
set_param([model '/Setpoint_cm'], 'Port', '3');

addBlock('simulink/Discrete/Discrete Transfer Fcn', [model '/Distance_Filter'], [145 58 255 102]);
set_param([model '/Distance_Filter'], 'Numerator', '[0.2]', 'Denominator', '[1 -0.8]', 'SampleTime', '0.05');

addBlock('simulink/Math Operations/Sum', [model '/Error_SetpointMinusDistance'], [320 240 350 320]);
set_param([model '/Error_SetpointMinusDistance'], 'Inputs', '+-');

% Fuzzy branch: distance and tilt are muxed into one vector input.
addBlock('simulink/Signal Routing/Mux', [model '/Fuzzy_Input_Mux'], [330 120 360 190]);
set_param([model '/Fuzzy_Input_Mux'], 'Inputs', '2');
fuzzyBlockPath = addFuzzyController(model);

% PID branch is optional in the report/demo. Manual Switch selects Fuzzy or PID.
pidBlockPath = addPidController(model);

addBlock('simulink/Discontinuities/Saturation', [model '/PID_Output_0_100'], [620 278 710 332]);
set_param([model '/PID_Output_0_100'], 'UpperLimit', '100', 'LowerLimit', '0');

addBlock('simulink/Signal Routing/Manual Switch', [model '/Select_Fuzzy_or_PID'], [760 160 795 260]);

% PWM generation: compare the selected warning level against a 0..100 carrier.
addBlock('simulink/Sources/Repeating Sequence', [model '/PWM_Carrier_0_100'], [835 330 955 380]);
set_param([model '/PWM_Carrier_0_100'], 'rep_seq_t', '[0 0.05]', 'rep_seq_y', '[0 100]');

addBlock('simulink/Logic and Bit Operations/Relational Operator', [model '/PWM_Comparator'], [990 235 1055 285]);
set_param([model '/PWM_Comparator'], 'Operator', '>');

addBlock('simulink/Discontinuities/Saturation', [model '/Buzzer_PWM_0_1'], [1090 238 1180 282]);
set_param([model '/Buzzer_PWM_0_1'], 'UpperLimit', '1', 'LowerLimit', '0');

addBlock('simulink/Sinks/Out1', [model '/Buzzer_PWM_Output'], [1235 250 1285 270]);
set_param([model '/Buzzer_PWM_Output'], 'Port', '1');

% Scopes and display blocks for verification screenshots.
addBlock('simulink/Sinks/Scope', [model '/Scope_Distance'], [320 35 370 85]);
addBlock('simulink/Sinks/Scope', [model '/Scope_Error'], [405 280 455 330]);
addBlock('simulink/Sinks/Scope', [model '/Scope_Control_Level'], [835 175 885 225]);
addBlock('simulink/Sinks/Scope', [model '/Scope_PWM_Output'], [1235 300 1285 350]);
addBlock('simulink/Sinks/Display', [model '/Warning_Level_Display'], [835 95 915 135]);

% Signal wiring
add_line(model, 'Distance_cm/1', 'Distance_Filter/1', 'autorouting', 'on');
add_line(model, 'Distance_Filter/1', 'Scope_Distance/1', 'autorouting', 'on');
add_line(model, 'Setpoint_cm/1', 'Error_SetpointMinusDistance/1', 'autorouting', 'on');
add_line(model, 'Distance_Filter/1', 'Error_SetpointMinusDistance/2', 'autorouting', 'on');
add_line(model, 'Error_SetpointMinusDistance/1', [get_param(pidBlockPath, 'Name') '/1'], 'autorouting', 'on');
add_line(model, 'Error_SetpointMinusDistance/1', 'Scope_Error/1', 'autorouting', 'on');
add_line(model, [get_param(pidBlockPath, 'Name') '/1'], 'PID_Output_0_100/1', 'autorouting', 'on');
add_line(model, 'Distance_Filter/1', 'Fuzzy_Input_Mux/1', 'autorouting', 'on');
add_line(model, 'Tilt_deg/1', 'Fuzzy_Input_Mux/2', 'autorouting', 'on');
add_line(model, 'Fuzzy_Input_Mux/1', [get_param(fuzzyBlockPath, 'Name') '/1'], 'autorouting', 'on');
add_line(model, [get_param(fuzzyBlockPath, 'Name') '/1'], 'Select_Fuzzy_or_PID/1', 'autorouting', 'on');
add_line(model, 'PID_Output_0_100/1', 'Select_Fuzzy_or_PID/2', 'autorouting', 'on');
add_line(model, 'Select_Fuzzy_or_PID/1', 'Scope_Control_Level/1', 'autorouting', 'on');
add_line(model, 'Select_Fuzzy_or_PID/1', 'Warning_Level_Display/1', 'autorouting', 'on');
add_line(model, 'Select_Fuzzy_or_PID/1', 'PWM_Comparator/1', 'autorouting', 'on');
add_line(model, 'PWM_Carrier_0_100/1', 'PWM_Comparator/2', 'autorouting', 'on');
add_line(model, 'PWM_Comparator/1', 'Buzzer_PWM_0_1/1', 'autorouting', 'on');
add_line(model, 'Buzzer_PWM_0_1/1', 'Buzzer_PWM_Output/1', 'autorouting', 'on');
add_line(model, 'Buzzer_PWM_0_1/1', 'Scope_PWM_Output/1', 'autorouting', 'on');

% Add a compact annotation for the report/demo.
annotation = sprintf(['Smart Cane Control Model\n' ...
    'Distance + tilt -> Fuzzy warning level (0..100)\n' ...
    'Optional PID branch uses error = setpoint - filtered distance\n' ...
    'PWM comparator drives buzzer output']);
Simulink.Annotation(model, annotation);

save_system(model, modelFile);
fprintf('Created %s in %s\n', modelFile, pwd);
fprintf('Use Select_Fuzzy_or_PID to switch between fuzzy and PID branches.\n');
end

function fuzzyBlockPath = addFuzzyController(model)
fuzzyBlockPath = [model '/Fuzzy_Warning_Controller'];
fisName = 'SmartCaneFuzzy';

try
    fisFile = createFisFile(fisName);
    addBlock('fuzzy_logic_control/Fuzzy Logic Controller', fuzzyBlockPath, [455 128 610 202]);
    set_param(fuzzyBlockPath, 'FIS', fisFile);
catch
    if blockExists(fuzzyBlockPath)
        delete_block(fuzzyBlockPath);
    end
    createFallbackFuzzySubsystem(model, fuzzyBlockPath);
end
end

function pidBlockPath = addPidController(model)
pidBlockPath = [model '/Optional_PID_Controller'];

try
    addBlock('simulink/Continuous/PID Controller', pidBlockPath, [455 275 575 335]);
    set_param(pidBlockPath, 'P', '1.4', 'I', '0.05', 'D', '0.02');
catch
    if blockExists(pidBlockPath)
        delete_block(pidBlockPath);
    end
    createFallbackPidSubsystem(model, pidBlockPath);
end
end

function fisFile = createFisFile(fisName)
if exist('mamfis', 'file') ~= 2 || exist('writeFIS', 'file') ~= 2
    error('Fuzzy Logic Toolbox is not available.');
end

fis = mamfis('Name', fisName);

fis = addInput(fis, [0 200], 'Name', 'distance_cm');
fis = addMF(fis, 'distance_cm', 'trapmf', [0 0 25 45], 'Name', 'very_close');
fis = addMF(fis, 'distance_cm', 'trimf', [30 70 110], 'Name', 'near');
fis = addMF(fis, 'distance_cm', 'trapmf', [90 130 200 200], 'Name', 'safe');

fis = addInput(fis, [0 90], 'Name', 'tilt_deg');
fis = addMF(fis, 'tilt_deg', 'trapmf', [0 0 10 20], 'Name', 'upright');
fis = addMF(fis, 'tilt_deg', 'trimf', [15 35 55], 'Name', 'tilted');
fis = addMF(fis, 'tilt_deg', 'trapmf', [50 70 90 90], 'Name', 'fall_risk');

fis = addOutput(fis, [0 100], 'Name', 'warning_level');
fis = addMF(fis, 'warning_level', 'trapmf', [0 0 10 25], 'Name', 'low');
fis = addMF(fis, 'warning_level', 'trimf', [20 45 70], 'Name', 'medium');
fis = addMF(fis, 'warning_level', 'trapmf', [60 80 100 100], 'Name', 'high');

% Rule columns: distance tilt output weight AND=1.
rules = [ ...
    1 1 3 1 1; ...
    1 2 3 1 1; ...
    1 3 3 1 1; ...
    2 1 2 1 1; ...
    2 2 2 1 1; ...
    2 3 3 1 1; ...
    3 1 1 1 1; ...
    3 2 2 1 1; ...
    3 3 3 1 1];
fis = addRule(fis, rules);

fisFile = [fisName '.fis'];
writeFIS(fis, fisFile);
end

function createFallbackFuzzySubsystem(model, blockPath)
addBlock('simulink/Ports & Subsystems/Subsystem', blockPath, [455 128 610 202]);

% Remove default subsystem content.
delete_line(blockPath, 'In1/1', 'Out1/1');
delete_block([blockPath '/In1']);
delete_block([blockPath '/Out1']);

addBlock('simulink/Sources/In1', [blockPath '/distance_tilt_vector'], [35 60 65 80]);
addBlock('simulink/Signal Routing/Demux', [blockPath '/Demux'], [110 48 140 102]);
set_param([blockPath '/Demux'], 'Outputs', '2');

addBlock('simulink/Lookup Tables/1-D Lookup Table', [blockPath '/Distance_Risk_Map'], [195 35 315 75]);
set_param([blockPath '/Distance_Risk_Map'], ...
    'BreakpointsForDimension1', '[0 30 60 100 200]', ...
    'Table', '[100 90 60 25 5]');

addBlock('simulink/Lookup Tables/1-D Lookup Table', [blockPath '/Tilt_Risk_Map'], [195 100 315 140]);
set_param([blockPath '/Tilt_Risk_Map'], ...
    'BreakpointsForDimension1', '[0 15 35 55 75 90]', ...
    'Table', '[0 5 25 55 90 100]');

addBlock('simulink/Math Operations/Gain', [blockPath '/Distance_Weight_0_7'], [360 35 430 75]);
set_param([blockPath '/Distance_Weight_0_7'], 'Gain', '0.7');

addBlock('simulink/Math Operations/Gain', [blockPath '/Tilt_Weight_0_3'], [360 100 430 140]);
set_param([blockPath '/Tilt_Weight_0_3'], 'Gain', '0.3');

addBlock('simulink/Math Operations/Sum', [blockPath '/Weighted_Sum'], [480 65 515 115]);
set_param([blockPath '/Weighted_Sum'], 'Inputs', '++');

addBlock('simulink/Discontinuities/Saturation', [blockPath '/Warning_0_100'], [555 70 645 110]);
set_param([blockPath '/Warning_0_100'], 'UpperLimit', '100', 'LowerLimit', '0');

addBlock('simulink/Sinks/Out1', [blockPath '/warning_level'], [700 80 730 100]);

add_line(blockPath, 'distance_tilt_vector/1', 'Demux/1', 'autorouting', 'on');
add_line(blockPath, 'Demux/1', 'Distance_Risk_Map/1', 'autorouting', 'on');
add_line(blockPath, 'Demux/2', 'Tilt_Risk_Map/1', 'autorouting', 'on');
add_line(blockPath, 'Distance_Risk_Map/1', 'Distance_Weight_0_7/1', 'autorouting', 'on');
add_line(blockPath, 'Tilt_Risk_Map/1', 'Tilt_Weight_0_3/1', 'autorouting', 'on');
add_line(blockPath, 'Distance_Weight_0_7/1', 'Weighted_Sum/1', 'autorouting', 'on');
add_line(blockPath, 'Tilt_Weight_0_3/1', 'Weighted_Sum/2', 'autorouting', 'on');
add_line(blockPath, 'Weighted_Sum/1', 'Warning_0_100/1', 'autorouting', 'on');
add_line(blockPath, 'Warning_0_100/1', 'warning_level/1', 'autorouting', 'on');
end

function createFallbackPidSubsystem(model, blockPath)
addBlock('simulink/Ports & Subsystems/Subsystem', blockPath, [455 275 575 335]);

delete_line(blockPath, 'In1/1', 'Out1/1');
delete_block([blockPath '/In1']);
delete_block([blockPath '/Out1']);

addBlock('simulink/Sources/In1', [blockPath '/error'], [35 75 65 95]);
addBlock('simulink/Math Operations/Gain', [blockPath '/P_Gain'], [120 40 190 80]);
set_param([blockPath '/P_Gain'], 'Gain', '1.4');
addBlock('simulink/Discrete/Discrete-Time Integrator', [blockPath '/I_Term'], [120 110 210 150]);
set_param([blockPath '/I_Term'], 'gainval', '0.05', 'SampleTime', '0.05');
addBlock('simulink/Discrete/Unit Delay', [blockPath '/Previous_Error'], [105 190 155 230]);
set_param([blockPath '/Previous_Error'], 'SampleTime', '0.05');
addBlock('simulink/Math Operations/Sum', [blockPath '/Error_Difference'], [195 180 230 230]);
set_param([blockPath '/Error_Difference'], 'Inputs', '+-');
addBlock('simulink/Math Operations/Gain', [blockPath '/D_Term'], [260 188 330 222]);
set_param([blockPath '/D_Term'], 'Gain', '0.4');
addBlock('simulink/Math Operations/Sum', [blockPath '/PID_Sum'], [270 92 305 168]);
set_param([blockPath '/PID_Sum'], 'Inputs', '+++');
addBlock('simulink/Sinks/Out1', [blockPath '/pid_output'], [360 120 390 140]);

add_line(blockPath, 'error/1', 'P_Gain/1', 'autorouting', 'on');
add_line(blockPath, 'error/1', 'I_Term/1', 'autorouting', 'on');
add_line(blockPath, 'error/1', 'Previous_Error/1', 'autorouting', 'on');
add_line(blockPath, 'error/1', 'Error_Difference/1', 'autorouting', 'on');
add_line(blockPath, 'Previous_Error/1', 'Error_Difference/2', 'autorouting', 'on');
add_line(blockPath, 'Error_Difference/1', 'D_Term/1', 'autorouting', 'on');
add_line(blockPath, 'P_Gain/1', 'PID_Sum/1', 'autorouting', 'on');
add_line(blockPath, 'I_Term/1', 'PID_Sum/2', 'autorouting', 'on');
add_line(blockPath, 'D_Term/1', 'PID_Sum/3', 'autorouting', 'on');
add_line(blockPath, 'PID_Sum/1', 'pid_output/1', 'autorouting', 'on');
end

function addBlock(source, destination, position)
add_block(source, destination, 'Position', position);
end

function exists = blockExists(blockPath)
try
    get_param(blockPath, 'Handle');
    exists = true;
catch
    exists = false;
end
end
