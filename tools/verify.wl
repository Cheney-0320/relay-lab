(* Run from Mathematica: Get[SystemDialogInput["FileOpen"]] and select this .wl *)
Module[{folder, file, rows, head, team, field, net, fail, hrs, day, evo},
 folder = DirectoryName[DirectoryName[ExpandFileName[$InputFileName]]];
 file = FileNameJoin[{folder, "out", "daily.csv"}];
 If[!FileExistsQ[file], Print["Run python run.py in the project first."]; Return[$Failed]];
 rows = Import[file, "CSV", CharacterEncoding -> "UTF8"];
 head = First[rows];
 team = Select[Rest[rows], #[[2]] == "协同进化" &];
 If[Length[team] != 56, Print["Expected 56 hold-out shifts."]; Return[$Failed]];
 field[key_] := team[[All, First[FirstPosition[head, key]]]];
 net = 23 Total[field["done"]] - 85 Total[field["short"]] - 45 Total[field["missed"]] - 200 Total[field["moves"]];
 hrs = Total[3 field["staff"] (field["periods"] + field["extra"]) + field["moves"]]/12;
 fail = Total[field["missed"]];
 Print[Grid[{{"Metric", "Independent calculation", "From Python"},
    {"Contribution (CNY)", N[net/100], N[Total[field["net"]]/100]},
    {"Labor hours", N[hrs], N[Total[field["hours12"]]/12]},
    {"Main parcels left", fail, Total[field["missed"]] }}, Frame -> All]];
 Print[If[net == Total[field["net"]] && 12 hrs == Total[field["hours12"]] &&
    field["done"] + field["short"] == field["signed"], "PASS", "CHECK"]];
 evo = Rest[Import[FileNameJoin[{folder,"out","evolution.csv"}],"CSV",CharacterEncoding -> "UTF8"]];
 ListLinePlot[evo[[All, {1, 9}]] . DiagonalMatrix[{1, 1/100}],
    Frame -> True, FrameLabel -> {"Update","Training contribution (CNY)"}, PlotRange -> All,
    PlotMarkers -> Automatic, ImageSize -> 560]
]
