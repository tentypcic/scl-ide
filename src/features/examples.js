export const demo = [
  [
    'OB_Linia.scl',
    `ORGANIZATION_BLOCK "OB_Linia"
BEGIN
    // Ustaw Start w DB lub uruchom scenariusz w zakładce Testy.
    "Instancja"(Start := "Sygnaly".Start,
                Wysuniety := "Sygnaly".Wysuniety,
                Zawor => "Sygnaly".Zawor,
                Sztuki => "Sygnaly".Sztuki);
END_ORGANIZATION_BLOCK`,
  ],
  [
    'FB_Silownik.scl',
    `FUNCTION_BLOCK "FB_Silownik"
VAR_INPUT
    Start, Wysuniety : BOOL;
END_VAR
VAR_OUTPUT
    Zawor : BOOL;
    Sztuki : DINT;
END_VAR
VAR
    Zbocze : R_TRIG;
END_VAR
BEGIN
    #Zbocze(CLK := #Wysuniety);
    IF #Zbocze.Q THEN
        #Sztuki := "FC_Dodaj"(Wartosc := #Sztuki);
    END_IF;
    #Zawor := #Start AND NOT #Wysuniety;
END_FUNCTION_BLOCK`,
  ],
  [
    'FC_Dodaj.scl',
    `FUNCTION "FC_Dodaj" : DINT
VAR_INPUT
    Wartosc : DINT;
END_VAR
BEGIN
    #FC_Dodaj := #Wartosc + 1;
END_FUNCTION`,
  ],
  ['DB_Instancja.scl', 'DATA_BLOCK "Instancja"\n"FB_Silownik"\nBEGIN\nEND_DATA_BLOCK'],
  [
    'DB_Sygnaly.scl',
    `DATA_BLOCK "Sygnaly"
STRUCT
    Start : BOOL;
    Wysuniety : BOOL;
    Zawor : BOOL;
    Sztuki : DINT;
END_STRUCT;
BEGIN
END_DATA_BLOCK`,
  ],
];
export const demoSteps = [
  { set: { '"Sygnaly".Start': true }, cycles: 1, expect: { '"Sygnaly".Zawor': true } },
  {
    cycles: 4,
    cylinder: { valve: '"Sygnaly".Zawor', extended: '"Sygnaly".Wysuniety', travelMs: 60 },
    expect: { '"Sygnaly".Sztuki': 1 },
  },
  { set: { '"Sygnaly".Start': false }, cycles: 1, expect: { '"Sygnaly".Zawor': false } },
];
