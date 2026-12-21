import React, { Component } from "react";

import Tooltip from "../tooltip";
import BlockImage from "./blockImage";
import { getCarpetBlockIds } from "./carpets";

import MapModes from "./json/mapModes.json";

import "./blockSelection.css";

class BlockSelection extends Component {
  cssRGB(RGBArray) {
    // RGB array to css compatible string
    return `rgb(${RGBArray.join(", ")})`;
  }

  getColourSetBox = (colourSet) => {
    const { optionValue_staircasing } = this.props;
    let background;
    switch (optionValue_staircasing) {
      case MapModes.SCHEMATIC_NBT.staircaseModes.TUSK16.uniqueId: {
        background = this.cssRGB(colourSet.tonesRGB.light);
        break;
      }
      case MapModes.SCHEMATIC_NBT.staircaseModes.TUSK32.uniqueId: {
        background = `linear-gradient(${this.cssRGB(colourSet.tonesRGB.dark)} 50%, ${this.cssRGB(colourSet.tonesRGB.light)} 50%)`;
        break;
      }
      default: {
        throw new Error("Unknown staircasing value");
      }
    }
    return <div className="colourSetBox" style={{ background }} />;
  };

  getColourSetToneToggle = (colourSetId, colourSet, tone, tooltipText) => {
    const { disabledTones, onToggleColourTone } = this.props;
    return (
      <Tooltip tooltipText={tooltipText}>
        <div
          className="colourSetBox"
          onClick={() => onToggleColourTone(colourSetId, tone)}
          style={{
            background: this.cssRGB(colourSet.tonesRGB[tone]),
            cursor: "pointer",
            ...(!disabledTones[colourSetId].has(tone) && {
              filter: "drop-shadow(0 0 4px #658968)",
            }),
          }}
        />
      </Tooltip>
    );
  };

  getColourSetTones = (colourSetId, colourSet) => {
    const { optionValue_staircasing } = this.props;
    if (optionValue_staircasing !== MapModes.SCHEMATIC_NBT.staircaseModes.TUSK32.uniqueId) {
      return null;
    }
    return (
      <React.Fragment>
        {this.getColourSetToneToggle(colourSetId, colourSet, "dark", "DARK SHADE")}
        {this.getColourSetToneToggle(colourSetId, colourSet, "light", "BRIGHT SHADE")}
      </React.Fragment>
    );
  };

  render() {
    const { coloursJSON, getLocaleString, onChangeColourSetBlock, onSelectAllCarpets, onSelectNoCarpets, optionValue_version, selectedBlocks, onGetPDNPaletteClicked } =
      this.props;
    const carpetBlockIds = getCarpetBlockIds(coloursJSON);
    return (
      <div className="section blockSelectionDiv">
        <h2 id="blockselectiontitle">{getLocaleString("BLOCK-SELECTION/CARPETS-TITLE")}</h2>
        <button type="button" onClick={onSelectAllCarpets}>
          {getLocaleString("BLOCK-SELECTION/SELECT-ALL")}
        </button>
        <button type="button" onClick={onSelectNoCarpets}>
          {getLocaleString("BLOCK-SELECTION/SELECT-NONE")}
        </button>
        <Tooltip tooltipText={getLocaleString("BLOCK-SELECTION/PRESETS/DOWNLOAD-TT")}>
          <button type="button" onClick={onGetPDNPaletteClicked}>
            {getLocaleString("BLOCK-SELECTION/PRESETS/DOWNLOAD")}
          </button>
        </Tooltip>
        {Object.entries(carpetBlockIds)
          .filter(([colourSetId, blockId]) => optionValue_version.MCVersion in coloursJSON[colourSetId].blocks[blockId].validVersions)
          .map(([colourSetId, blockId]) => {
            const colourSet = coloursJSON[colourSetId];
            const isSelected = selectedBlocks[colourSetId] === blockId;
            return (
              <div key={colourSetId} className="colourSet">
                {this.getColourSetBox(colourSet)}
                {this.getColourSetTones(colourSetId, colourSet)}
                <label>
                  <Tooltip tooltipText={colourSet.blocks[blockId].displayName}>
                    <BlockImage
                      coloursJSON={coloursJSON}
                      colourSetId={colourSetId}
                      blockId={blockId}
                      onClick={() => onChangeColourSetBlock(colourSetId, isSelected ? "-1" : blockId)}
                      style={{
                        cursor: "pointer",
                        ...(isSelected
                          ? { filter: "drop-shadow(0 0 4px #658968)", backgroundColor: "#658968" }
                          : { opacity: 0.35 }),
                      }}
                    />
                  </Tooltip>
                </label>
              </div>
            );
          })}
      </div>
    );
  }
}

export default BlockSelection;
