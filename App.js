import { StatusBar } from "expo-status-bar";
import { useState, useRef, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Animated,
  Easing,
  Modal,
  FlatList,
  SafeAreaView,
  Platform,
  Switch,
} from "react-native";
import Svg, { G, Path, Text as SvgText, Circle } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";

const COLORS = [
  "#FF6B6B",
  "#FFD93D",
  "#6BCB77",
  "#4D96FF",
  "#FF922B",
  "#CC5DE8",
  "#20C997",
  "#F06595",
  "#74C0FC",
  "#A9E34B",
  "#FFA94D",
  "#DA77F2",
];

const WHEEL_SIZE = 300;
const CENTER = WHEEL_SIZE / 2;
const OPTIONS_KEY = "@spinwheel_options";
const SETTINGS_KEY = "@spinwheel_settings";
const LISTS_KEY = "@spinwheel_lists";
const DEFAULT_OPTIONS = ["Option 1", "Option 2", "Option 3", "Option 4"];

const LIGHT = {
  bg: "#f8f9fa",
  card: "#ffffff",
  title: "#222222",
  text: "#333333",
  subtext: "#888888",
  border: "#dee2e6",
  inputBg: "#ffffff",
  removeBtnColor: "#aaaaaa",
  pointerColor: "#222222",
  emptyWheelBg: "#e9ecef",
  emptyWheelText: "#aaaaaa",
  settingsBorder: "#eeeeee",
  settingsLabel: "#444444",
};

const DARK = {
  bg: "#121212",
  card: "#1e1e1e",
  title: "#f1f1f1",
  text: "#dddddd",
  subtext: "#888888",
  border: "#333333",
  inputBg: "#2a2a2a",
  removeBtnColor: "#666666",
  pointerColor: "#f1f1f1",
  emptyWheelBg: "#2a2a2a",
  emptyWheelText: "#555555",
  settingsBorder: "#2a2a2a",
  settingsLabel: "#cccccc",
};

function polarToCartesian(cx, cy, radius, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function slicePath(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x} ${start.y}`,
    `A ${radius} ${radius} 0 ${largeArc} 0 ${end.x} ${end.y}`,
    "Z",
  ].join(" ");
}

function SpinWheel({ options }) {
  if (options.length === 0) return null;

  if (options.length === 1) {
    return (
      <Svg width={WHEEL_SIZE} height={WHEEL_SIZE}>
        <Circle cx={CENTER} cy={CENTER} r={CENTER - 2} fill={COLORS[0]} />
        <SvgText
          x={CENTER}
          y={CENTER}
          fill='#fff'
          fontSize={16}
          fontWeight='bold'
          textAnchor='middle'
          alignmentBaseline='middle'
        >
          {options[0].length > 14 ? options[0].slice(0, 14) + "…" : options[0]}
        </SvgText>
      </Svg>
    );
  }

  const sliceAngle = 360 / options.length;

  return (
    <Svg width={WHEEL_SIZE} height={WHEEL_SIZE}>
      <G>
        {options.map((option, i) => {
          const startAngle = i * sliceAngle;
          const endAngle = startAngle + sliceAngle;
          const midAngle = startAngle + sliceAngle / 2;
          const labelPos = polarToCartesian(
            CENTER,
            CENTER,
            CENTER * 0.62,
            midAngle,
          );

          return (
            <G key={i}>
              <Path
                d={slicePath(CENTER, CENTER, CENTER - 2, startAngle, endAngle)}
                fill={COLORS[i % COLORS.length]}
                stroke='#fff'
                strokeWidth={2}
              />
              <SvgText
                x={labelPos.x}
                y={labelPos.y}
                fill='#fff'
                fontSize={options.length > 8 ? 10 : 13}
                fontWeight='bold'
                textAnchor='middle'
                alignmentBaseline='middle'
                transform={`rotate(${midAngle - 90}, ${labelPos.x}, ${labelPos.y})`}
              >
                {option.length > 10 ? option.slice(0, 10) + "…" : option}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

function SettingRow({ label, value, onValueChange, theme }) {
  return (
    <View
      style={[settingStyles.row, { borderBottomColor: theme.settingsBorder }]}
    >
      <Text style={[settingStyles.label, { color: theme.settingsLabel }]}>
        {label}
      </Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: "#767577", true: "#4D96FF" }}
        thumbColor='#fff'
      />
    </View>
  );
}

const settingStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  label: {
    fontSize: 16,
  },
});

export default function App() {
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [inputText, setInputText] = useState("");
  const [isSpinning, setIsSpinning] = useState(false);
  const [result, setResult] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showLists, setShowLists] = useState(false);
  const [savedLists, setSavedLists] = useState({});
  const [listNameInput, setListNameInput] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [autoRemove, setAutoRemove] = useState(false);

  const spinValue = useRef(new Animated.Value(0)).current;
  const currentRotation = useRef(0);

  const theme = darkMode ? DARK : LIGHT;

  useEffect(() => {
    AsyncStorage.multiGet([OPTIONS_KEY, SETTINGS_KEY, LISTS_KEY]).then(
      ([[, opts], [, settings], [, lists]]) => {
        if (opts) setOptions(JSON.parse(opts));
        if (settings) {
          const s = JSON.parse(settings);
          setDarkMode(s.darkMode ?? false);
          setAutoRemove(s.autoRemove ?? false);
        }
        if (lists) setSavedLists(JSON.parse(lists));
      },
    );
  }, []);

  function saveOptions(next) {
    setOptions(next);
    AsyncStorage.setItem(OPTIONS_KEY, JSON.stringify(next));
  }

  function saveSettings(next) {
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  }

  function persistLists(next) {
    setSavedLists(next);
    AsyncStorage.setItem(LISTS_KEY, JSON.stringify(next));
  }

  function saveCurrentList() {
    const name = listNameInput.trim();
    if (!name || options.length === 0) return;
    persistLists({ ...savedLists, [name]: [...options] });
    setListNameInput("");
  }

  function loadList(name) {
    saveOptions(savedLists[name]);
    setShowLists(false);
  }

  function deleteList(name) {
    const next = { ...savedLists };
    delete next[name];
    persistLists(next);
  }

  function toggleDarkMode(val) {
    setDarkMode(val);
    saveSettings({ darkMode: val, autoRemove });
  }

  function toggleAutoRemove(val) {
    setAutoRemove(val);
    saveSettings({ darkMode, autoRemove: val });
  }

  function addOption() {
    const trimmed = inputText.trim();
    if (!trimmed || options.includes(trimmed)) return;
    saveOptions([...options, trimmed]);
    setInputText("");
  }

  function removeOption(index) {
    saveOptions(options.filter((_, i) => i !== index));
  }

  function spin() {
    if (isSpinning || options.length < 2) return;

    const sliceAngle = 360 / options.length;
    const extraSpins = 5 + Math.floor(Math.random() * 5);
    const randomOffset = Math.random() * 360;
    const totalDegrees = extraSpins * 360 + randomOffset;

    const newRotation = currentRotation.current + totalDegrees;
    currentRotation.current = newRotation;

    setIsSpinning(true);
    setResult(null);
    spinValue.setValue(newRotation - totalDegrees);

    Animated.timing(spinValue, {
      toValue: newRotation,
      duration: 4000,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      const normalised = newRotation % 360;
      const winnerIndex =
        Math.floor(((360 - normalised) % 360) / sliceAngle) % options.length;
      setResult(options[winnerIndex]);
      setIsSpinning(false);
      setShowResult(true);
    });
  }

  function dismissResult() {
    if (autoRemove && result) {
      saveOptions(options.filter((o) => o !== result));
    }
    setShowResult(false);
  }

  const rotate = spinValue.interpolate({
    inputRange: [0, 360],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <StatusBar style={darkMode ? "light" : "dark"} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.headerSpacer, styles.listsIconWrapper]}
          onPress={() => setShowLists(true)}
        >
          <View style={[styles.settingsIconBg, { backgroundColor: theme.border }]}>
            <Ionicons name="bookmark" size={20} color={theme.title} />
          </View>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.title }]}>
          Spin the Wheel
        </Text>
        <TouchableOpacity
          style={[styles.headerSpacer, styles.settingsIconWrapper]}
          onPress={() => setShowSettings(true)}
        >
          <View style={[styles.settingsIconBg, { backgroundColor: theme.border }]}>
            <Ionicons name="settings-sharp" size={20} color={theme.title} />
          </View>
        </TouchableOpacity>
      </View>

      {/* Wheel */}
      <View style={styles.wheelContainer}>
        <View
          style={[styles.pointer, { borderTopColor: theme.pointerColor }]}
        />
        <Animated.View style={{ transform: [{ rotate }] }}>
          {options.length >= 1 ? (
            <SpinWheel options={options} />
          ) : (
            <View
              style={[
                styles.emptyWheel,
                { backgroundColor: theme.emptyWheelBg },
              ]}
            >
              <Text
                style={[styles.emptyWheelText, { color: theme.emptyWheelText }]}
              >
                Add at least{"\n"}2 options
              </Text>
            </View>
          )}
        </Animated.View>
      </View>

      {/* Spin button */}
      <TouchableOpacity
        style={[
          styles.spinBtn,
          (isSpinning || options.length < 2) && styles.spinBtnDisabled,
        ]}
        onPress={spin}
        disabled={isSpinning || options.length < 2}
      >
        <Text style={styles.spinBtnText}>
          {isSpinning ? "Spinning…" : "SPIN!"}
        </Text>
      </TouchableOpacity>

      {/* Add option input */}
      <View style={styles.inputRow}>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              borderColor: theme.border,
              color: theme.text,
            },
          ]}
          value={inputText}
          onChangeText={setInputText}
          placeholder='Add an option…'
          placeholderTextColor={theme.subtext}
          returnKeyType='done'
          onSubmitEditing={addOption}
        />
        <TouchableOpacity style={styles.addBtn} onPress={addOption}>
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Options list */}
      <FlatList
        data={options}
        keyExtractor={(_, i) => String(i)}
        style={styles.list}
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.listItem,
              {
                backgroundColor: theme.card,
                borderLeftColor: COLORS[index % COLORS.length],
              },
            ]}
          >
            <Text
              style={[styles.listItemText, { color: theme.text }]}
              numberOfLines={1}
            >
              {item}
            </Text>
            <TouchableOpacity
              onPress={() => removeOption(index)}
              style={styles.removeBtn}
            >
              <Text
                style={[styles.removeBtnText, { color: theme.removeBtnColor }]}
              >
                ✕
              </Text>
            </TouchableOpacity>
          </View>
        )}
      />

      {/* Result modal */}
      <Modal visible={showResult} transparent animationType='fade'>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.card }]}>
            <Text style={styles.modalEmoji}>🎉</Text>
            <Text style={[styles.modalLabel, { color: theme.subtext }]}>
              The wheel chose:
            </Text>
            <Text style={[styles.modalResult, { color: theme.title }]}>
              {result}
            </Text>
            {autoRemove && (
              <Text style={[styles.autoRemoveHint, { color: theme.subtext }]}>
                This option will be removed from the wheel.
              </Text>
            )}
            <TouchableOpacity style={styles.modalBtn} onPress={dismissResult}>
              <Text style={styles.modalBtnText}>Got it!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Lists modal */}
      <Modal visible={showLists} transparent animationType='slide'>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalBox,
              styles.listsBox,
              { backgroundColor: theme.card },
            ]}
          >
            <Text style={[styles.settingsTitle, { color: theme.title }]}>
              My Lists
            </Text>

            <View style={styles.saveListRow}>
              <TextInput
                style={[
                  styles.saveListInput,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                value={listNameInput}
                onChangeText={setListNameInput}
                placeholder='Save current as…'
                placeholderTextColor={theme.subtext}
                returnKeyType='done'
                onSubmitEditing={saveCurrentList}
              />
              <TouchableOpacity
                style={styles.saveListBtn}
                onPress={saveCurrentList}
              >
                <Ionicons name='save-outline' size={20} color='#fff' />
              </TouchableOpacity>
            </View>

            {Object.keys(savedLists).length === 0 ? (
              <Text style={[styles.emptyListsText, { color: theme.subtext }]}>
                No saved lists yet.
              </Text>
            ) : (
              <FlatList
                data={Object.keys(savedLists)}
                keyExtractor={(k) => k}
                style={styles.savedListsFlatList}
                renderItem={({ item }) => (
                  <View
                    style={[
                      styles.savedListItem,
                      { borderBottomColor: theme.settingsBorder },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.savedListName, { color: theme.text }]}>
                        {item}
                      </Text>
                      <Text style={[styles.savedListCount, { color: theme.subtext }]}>
                        {savedLists[item].length} option{savedLists[item].length !== 1 ? "s" : ""}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => loadList(item)}
                      style={styles.savedListAction}
                    >
                      <Ionicons name='play-circle-outline' size={30} color='#4D96FF' />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => deleteList(item)}
                      style={styles.savedListAction}
                    >
                      <Ionicons name='trash-outline' size={24} color='#aaaaaa' />
                    </TouchableOpacity>
                  </View>
                )}
              />
            )}

            <TouchableOpacity
              style={[styles.modalBtn, styles.settingsCloseBtn]}
              onPress={() => setShowLists(false)}
            >
              <Text style={styles.modalBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Settings modal */}
      <Modal visible={showSettings} transparent animationType='slide'>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalBox,
              styles.settingsBox,
              { backgroundColor: theme.card },
            ]}
          >
            <Text style={[styles.settingsTitle, { color: theme.title }]}>
              Settings
            </Text>
            <SettingRow
              label='Dark Mode'
              value={darkMode}
              onValueChange={toggleDarkMode}
              theme={theme}
            />
            <SettingRow
              label='Remove option after selection'
              value={autoRemove}
              onValueChange={toggleAutoRemove}
              theme={theme}
            />
            <TouchableOpacity
              style={[styles.modalBtn, styles.settingsCloseBtn]}
              onPress={() => setShowSettings(false)}
            >
              <Text style={styles.modalBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: "center",
    paddingTop: Platform.OS === "android" ? 30 : 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    paddingHorizontal: 16,
    marginVertical: 12,
  },
  headerSpacer: {
    flex: 1,
    alignItems: "flex-end",
  },
  listsIconWrapper: {
    alignItems: "flex-start",
  },
  settingsIconWrapper: {
    alignItems: "flex-end",
  },
  settingsIconBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
wheelContainer: {
    width: WHEEL_SIZE + 20,
    height: WHEEL_SIZE + 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  pointer: {
    position: "absolute",
    top: 4,
    width: 0,
    height: 0,
    borderLeftWidth: 12,
    borderRightWidth: 12,
    borderTopWidth: 28,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    zIndex: 10,
  },
  emptyWheel: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    borderRadius: WHEEL_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyWheelText: {
    fontSize: 16,
    textAlign: "center",
  },
  spinBtn: {
    backgroundColor: "#4D96FF",
    paddingHorizontal: 52,
    paddingVertical: 14,
    borderRadius: 30,
    marginBottom: 16,
    elevation: 4,
    boxShadow: "0px 4px 8px rgba(77, 150, 255, 0.35)",
  },
  spinBtnDisabled: {
    backgroundColor: "#b0c4de",
    boxShadow: "none",
    elevation: 0,
  },
  spinBtnText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 1,
  },
  inputRow: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 8,
    width: "90%",
  },
  input: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    marginRight: 8,
  },
  addBtn: {
    backgroundColor: "#6BCB77",
    paddingHorizontal: 18,
    borderRadius: 10,
    justifyContent: "center",
  },
  addBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
  list: {
    width: "90%",
    flex: 1,
  },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    borderLeftWidth: 4,
    borderRadius: 8,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    elevation: 1,
    boxShadow: "0px 1px 2px rgba(0, 0, 0, 0.06)",
  },
  listItemText: {
    flex: 1,
    fontSize: 15,
  },
  removeBtn: {
    padding: 4,
  },
  removeBtnText: {
    fontSize: 16,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalBox: {
    borderRadius: 20,
    padding: 36,
    alignItems: "center",
    width: "78%",
    elevation: 10,
    boxShadow: "0px 8px 16px rgba(0, 0, 0, 0.25)",
  },
  modalEmoji: {
    fontSize: 52,
    marginBottom: 8,
  },
  modalLabel: {
    fontSize: 16,
    marginBottom: 6,
  },
  modalResult: {
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 8,
  },
  autoRemoveHint: {
    fontSize: 13,
    textAlign: "center",
    marginBottom: 16,
  },
  modalBtn: {
    backgroundColor: "#4D96FF",
    paddingHorizontal: 36,
    paddingVertical: 12,
    borderRadius: 20,
    marginTop: 8,
  },
  modalBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
  settingsBox: {
    alignItems: "stretch",
    paddingHorizontal: 28,
    paddingVertical: 28,
  },
  settingsTitle: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 16,
    alignSelf: "center",
  },
  settingsCloseBtn: {
    alignSelf: "center",
    marginTop: 20,
    paddingHorizontal: 48,
  },
  listsBox: {
    alignItems: "stretch",
    paddingHorizontal: 24,
    paddingVertical: 28,
    width: "88%",
    maxHeight: "72%",
  },
  saveListRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  },
  saveListInput: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  saveListBtn: {
    backgroundColor: "#6BCB77",
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  savedListsFlatList: {
    maxHeight: 260,
  },
  savedListItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  savedListName: {
    fontSize: 15,
    fontWeight: "600",
  },
  savedListCount: {
    fontSize: 12,
    marginTop: 2,
  },
  savedListAction: {
    padding: 4,
    marginLeft: 8,
  },
  emptyListsText: {
    textAlign: "center",
    fontSize: 14,
    paddingVertical: 24,
  },
});
